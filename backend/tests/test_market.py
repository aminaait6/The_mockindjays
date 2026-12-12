"""Market side: batches, products, passport, advisor, orders, impact.

Acceptance criteria of SRS v2.0 section 17 covered here:
    CA-6  simulate a batch        -> C/N and moisture, alerts when out of range
    CA-7  publish a product       -> composition, lab badge, passport link
    CA-8  ask for a recommendation-> reasons for/against, unverified never first
    CA-9  order more than stock   -> 409 with a clear message
    CA-10 open the passport       -> origin, process, lab status, no account
    CA-12 impact report           -> quantities, transport, assumption notes
    CA-13 passport via QR         -> DZ-YYYY-NNN, the five stages, lab status

CA-12 and business rule 13.4 need the supply stream's `waste_listings` and
`purchase_offers` tables; now that they exist, both are tested end to end, with
the chain helpers of tests/test_supply.py.
"""

from __future__ import annotations

import datetime as dt
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai import advisor, planner
from app.ai import impact as impact_engine
from app.core.enums import UserRole
from app.db.base import Base
from app.models.core import Crop, User, WasteCategory
from app.models.market import (
    EmissionFactor,
    ImpactRecord,
    ProcessTarget,
    ProductionBatch,
    ProductRecipe,
)
from app.services import storage
from tests.conftest import BUYER, COMPANY

#: A second company, to prove a batch is never visible to another one.
COMPANY_B = {
    "email": "autre@exemple-compost.dz",
    "password": "motdepasse123",
    "role": "company",
    "full_name": "Autre Manager",
    "wilaya": "Tizi Ouzou",
    "lat": 36.71,
    "lng": 4.04,
    "company": {
        "name": "Autre Compost",
        "accepted_categories": ["manure"],
        "min_qty_kg": 500,
        "max_distance_km": 80,
        "capacity_kg_month": 5000,
    },
}

# --------------------------------------------------------------------------- #
# Fixtures: market-side reference data (the conftest fixture seeds core only)
# --------------------------------------------------------------------------- #
@pytest.fixture()
def market_ref(db_session: Session) -> dict[str, int]:
    """Composting targets, an emission factor, and categories with moisture.

    `date_palm_residue` and `manure` come from the shared fixture with
    `verified=False`; a third, verified category lets a test check the
    difference the verification flag makes.
    """
    palm = db_session.execute(
        select(WasteCategory).where(WasteCategory.code == "date_palm_residue")
    ).scalar_one()
    palm.typical_moisture_pct = 15.0
    manure = db_session.execute(
        select(WasteCategory).where(WasteCategory.code == "manure")
    ).scalar_one()
    manure.typical_moisture_pct = 65.0

    verified = WasteCategory(
        code="olive_pomace",
        name_fr="Grignons d'olive",
        name_ar="تفل الزيتون",
        typical_cn_min=28.0,
        typical_cn_max=32.0,
        typical_moisture_pct=55.0,
        source="test fixture with a precise citation",
        verified=True,
    )
    db_session.add_all(
        [
            verified,
            # A salt-sensitive crop, to exercise the salinity rule (IA-4).
            Crop(
                code="tomato",
                name_fr="Tomate",
                name_ar="الطماطم",
                source="test fixture",
                verified=True,
            ),
            ProcessTarget(
                process_type="composting",
                cn_min=25.0,
                cn_max=35.0,
                moisture_min_pct=50.0,
                moisture_max_pct=60.0,
                source="to be provided",
                verified=False,
            ),
            EmissionFactor(
                code="road_transport",
                value=0.4,
                unit="kg CO2e per t.km",
                source="to be provided",
                verified=False,
            ),
        ]
    )
    db_session.commit()
    return {"palm": palm.id, "manure": manure.id, "verified": verified.id}


@pytest.fixture()
def company_headers(auth_headers) -> dict[str, str]:
    return auth_headers(COMPANY)


@pytest.fixture()
def buyer_headers(auth_headers) -> dict[str, str]:
    return auth_headers(BUYER)


# --------------------------------------------------------------------------- #
# IA-3 planner, as pure functions (SRS 7: engines with unit tests)
# --------------------------------------------------------------------------- #
PALM = planner.MaterialRef(
    code="date_palm_residue", name="Palmes", cn_min=40, cn_max=90, moisture_pct=15, verified=False
)
MANURE = planner.MaterialRef(
    code="manure", name="Fumier", cn_min=15, cn_max=25, moisture_pct=65, verified=False
)
POMACE = planner.MaterialRef(
    code="olive_pomace", name="Grignons", cn_min=28, cn_max=32, moisture_pct=55, verified=True
)
NO_REFERENCE = planner.MaterialRef(code="mystery", name="Inconnu", verified=False)
COMPOSTING = planner.Targets(
    process_type="composting",
    cn_min=25,
    cn_max=35,
    moisture_min_pct=50,
    moisture_max_pct=60,
    source="to be provided",
    verified=False,
)


def test_mix_cn_is_a_mass_weighted_harmonic_mean() -> None:
    mix = [
        planner.MixInput(ref=PALM, quantity_kg=500),
        planner.MixInput(ref=MANURE, quantity_kg=300),
    ]
    # 800 / (500/65 + 300/20) = 35.3
    assert planner.mix_cn(mix) == 35.3
    # One material alone is its own midpoint.
    assert planner.mix_cn([planner.MixInput(ref=MANURE, quantity_kg=100)]) == 20.0


def test_mix_moisture_is_mass_weighted() -> None:
    mix = [
        planner.MixInput(ref=PALM, quantity_kg=500),
        planner.MixInput(ref=MANURE, quantity_kg=500),
    ]
    assert planner.mix_moisture_pct(mix) == 40.0
    # A measured value overrides the reference one.
    measured = [planner.MixInput(ref=PALM, quantity_kg=100, moisture_pct=30)]
    assert planner.mix_moisture_pct(measured) == 30.0


def test_missing_reference_data_gives_no_number() -> None:
    """IA-3 safeguard: missing data gives 'analysis required', not a guess."""
    mix = [planner.MixInput(ref=NO_REFERENCE, quantity_kg=100)]
    result = planner.plan_mix(mix, targets=COMPOSTING, additives=[PALM, MANURE])
    assert result.cn is None
    assert result.moisture_pct is None
    assert any("analysis required" in w for w in result.warnings)
    assert result.disclaimer == planner.DISCLAIMER


def test_unverified_reference_data_is_flagged() -> None:
    mix = [planner.MixInput(ref=PALM, quantity_kg=500), planner.MixInput(ref=MANURE, quantity_kg=300)]
    result = planner.plan_mix(mix, targets=COMPOSTING, additives=[PALM, MANURE])
    assert planner.W_UNVERIFIED_REFERENCE in result.warnings

    verified_only = [planner.MixInput(ref=POMACE, quantity_kg=400)]
    clean = planner.plan_mix(verified_only, targets=COMPOSTING, additives=[PALM, MANURE])
    assert planner.W_UNVERIFIED_REFERENCE not in clean.warnings


def test_contaminated_or_unknown_material_blocks_the_calculation() -> None:
    """Business rule 6."""
    contaminated = planner.plan_mix(
        [
            planner.MixInput(ref=POMACE, quantity_kg=400, contamination_visible=True),
            planner.MixInput(ref=MANURE, quantity_kg=100),
        ],
        targets=COMPOSTING,
    )
    assert contaminated.blocked is True
    assert contaminated.cn is None and contaminated.moisture_pct is None
    assert contaminated.warnings == [planner.W_BLOCKED]
    assert contaminated.suggestions == []

    unknown_ref = planner.MaterialRef(
        code=planner.UNKNOWN_CATEGORY_CODE, name="Non classe", cn_min=20, cn_max=30, moisture_pct=50
    )
    unknown = planner.plan_mix([planner.MixInput(ref=unknown_ref, quantity_kg=100)], COMPOSTING)
    assert unknown.blocked is True


def test_out_of_range_mix_warns_and_suggests_an_additive() -> None:
    mix = [planner.MixInput(ref=PALM, quantity_kg=1000)]  # C/N 65, moisture 15
    result = planner.plan_mix(mix, targets=COMPOSTING, additives=[PALM, MANURE, POMACE])
    assert planner.W_CN_OUT_OF_RANGE in result.warnings
    assert planner.W_MOISTURE_OUT_OF_RANGE in result.warnings
    assert any("brings C/N closer" in s and "(indicative)" in s for s in result.suggestions)
    assert any("moisture closer" in s for s in result.suggestions)
    # Never a validation claim.
    assert all("safe" not in s.lower() and "validated" not in s.lower() for s in result.suggestions)


def test_suggested_additive_quantity_reaches_the_target() -> None:
    """The suggestion is arithmetic, not a guess: recomputing confirms it."""
    quantity = planner.kg_to_reach_cn(current_cn=65.0, mass_kg=1000.0, additive_cn=20.0, target_cn=30.0)
    assert quantity is not None
    recomputed = planner.mix_cn(
        [
            planner.MixInput(ref=PALM, quantity_kg=1000),  # midpoint 65
            planner.MixInput(ref=MANURE, quantity_kg=quantity),  # midpoint 20
        ]
    )
    assert recomputed == pytest.approx(30.0, abs=0.1)


def test_water_and_dry_matter_formulas() -> None:
    water = planner.kg_of_water_to_reach_moisture(mass_kg=1000, current_pct=15, target_pct=55)
    assert water == pytest.approx(1000 * 40 / 45)
    assert planner.kg_of_water_to_reach_moisture(1000, 60, 55) is None

    dry = planner.kg_of_dry_matter_to_reach_moisture(
        mass_kg=1000, current_pct=70, target_pct=55, additive_pct=15
    )
    assert dry == pytest.approx(1000 * 15 / 40)
    assert planner.kg_of_dry_matter_to_reach_moisture(1000, 50, 55, 15) is None


def test_missing_targets_say_so_without_inventing_a_range() -> None:
    result = planner.plan_mix([planner.MixInput(ref=POMACE, quantity_kg=100)], targets=None)
    assert planner.W_NO_TARGETS in result.warnings
    assert result.targets is None
    assert result.cn == 30.0


def test_assumptions_are_always_visible() -> None:
    result = planner.plan_mix([planner.MixInput(ref=PALM, quantity_kg=100)], COMPOSTING)
    assert any("moyenne harmonique" in a for a in result.assumptions)
    assert any("analyse de laboratoire" in a for a in result.assumptions)
    assert any("Données de référence non vérifiées" in a for a in result.assumptions)


# --------------------------------------------------------------------------- #
# CA-6 — POST /batches/plan
# --------------------------------------------------------------------------- #
def test_ca6_plan_shows_cn_moisture_and_alerts(
    client: TestClient, company_headers: dict[str, str], market_ref: dict[str, int]
) -> None:
    """CA-6: C/N and moisture displayed; alerts if out of range or missing."""
    response = client.post(
        "/api/v1/batches/plan",
        json={
            "process_type": "composting",
            "inputs": [
                {"category_id": market_ref["palm"], "quantity_kg": 500},
                {"category_id": market_ref["manure"], "quantity_kg": 300},
            ],
        },
        headers=company_headers,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["cn"] == 35.3
    assert body["moisture_pct"] == pytest.approx(33.8, abs=0.1)
    assert planner.W_CN_OUT_OF_RANGE in body["warnings"]
    assert planner.W_MOISTURE_OUT_OF_RANGE in body["warnings"]
    assert planner.W_UNVERIFIED_REFERENCE in body["warnings"]
    assert body["suggestions"]
    assert body["disclaimer"] == "Indicatif. Validation en laboratoire requise."
    assert body["targets"]["cn_min"] == 25.0
    assert body["targets"]["verified"] is False
    assert body["blocked"] is False

    # Nothing is saved (SRS 10.6).
    assert client.get("/api/v1/batches", headers=company_headers).json()["total"] == 0


def test_plan_blocks_on_visible_contamination(
    client: TestClient, company_headers: dict[str, str], market_ref: dict[str, int]
) -> None:
    response = client.post(
        "/api/v1/batches/plan",
        json={
            "process_type": "composting",
            "inputs": [
                {"category_id": market_ref["palm"], "quantity_kg": 500, "contamination_visible": True}
            ],
        },
        headers=company_headers,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["blocked"] is True
    assert body["cn"] is None
    assert "Vérification humaine requise" in body["warnings"][0]


def test_plan_rejects_unknown_category_and_other_roles(
    client: TestClient, company_headers: dict[str, str], buyer_headers: dict[str, str]
) -> None:
    unknown = client.post(
        "/api/v1/batches/plan",
        json={"process_type": "composting", "inputs": [{"category_id": 9999, "quantity_kg": 10}]},
        headers=company_headers,
    )
    assert unknown.status_code == 422
    assert unknown.json()["code"] == "UNKNOWN_CATEGORY"

    forbidden = client.post(
        "/api/v1/batches/plan",
        json={"process_type": "composting", "inputs": [{"category_id": 1, "quantity_kg": 10}]},
        headers=buyer_headers,
    )
    assert forbidden.status_code == 403
    assert forbidden.json()["code"] == "ROLE_NOT_ALLOWED"

    assert client.post("/api/v1/batches/plan", json={}).status_code == 401


# --------------------------------------------------------------------------- #
# POST /batches and the batch lifecycle
# --------------------------------------------------------------------------- #
def _create_batch(client: TestClient, headers: dict[str, str], category_id: int, kg: float = 500):
    return client.post(
        "/api/v1/batches",
        json={
            "process_type": "composting",
            "inputs": [{"category_id": category_id, "quantity_kg": kg}],
        },
        headers=headers,
    )


def test_batch_code_is_dz_year_sequence(
    client: TestClient, company_headers: dict[str, str], market_ref: dict[str, int]
) -> None:
    year = dt.date.today().year
    first = _create_batch(client, company_headers, market_ref["verified"])
    assert first.status_code == 201, first.text
    assert first.json()["batch_code"] == f"DZ-{year}-001"
    assert first.json()["status"] == "planned"
    # The calculation is saved with the batch.
    assert first.json()["cn"] == 30.0
    assert first.json()["inputs"][0]["manual_entry"] is True

    second = _create_batch(client, company_headers, market_ref["verified"])
    assert second.json()["batch_code"] == f"DZ-{year}-002"


def test_batches_are_listed_per_company_only(
    client: TestClient,
    auth_headers,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
) -> None:
    _create_batch(client, company_headers, market_ref["verified"])
    mine = client.get("/api/v1/batches", headers=company_headers).json()
    assert mine["total"] == 1
    assert set(mine) == {"items", "total", "page", "page_size"}

    other = client.get("/api/v1/batches", headers=auth_headers(COMPANY_B)).json()
    assert other["total"] == 0


def test_batch_detail_records_and_ownership(
    client: TestClient,
    auth_headers,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
) -> None:
    batch_id = _create_batch(client, company_headers, market_ref["verified"]).json()["id"]

    record = client.post(
        f"/api/v1/batches/{batch_id}/records",
        json={"step": "Mixing and piling", "notes": "windrow 1"},
        headers=company_headers,
    )
    assert record.status_code == 201, record.text

    detail = client.get(f"/api/v1/batches/{batch_id}", headers=company_headers).json()
    assert [r["step"] for r in detail["records"]] == ["Mixing and piling"]
    assert detail["inputs"][0]["category_code"] == "olive_pomace"
    assert detail["total_quantity_kg"] == 500.0

    stranger = client.get(f"/api/v1/batches/{batch_id}", headers=auth_headers(COMPANY_B))
    assert stranger.status_code == 403
    assert client.get("/api/v1/batches/4242", headers=company_headers).status_code == 404


def test_batch_status_is_forward_only(
    client: TestClient, company_headers: dict[str, str], market_ref: dict[str, int]
) -> None:
    """Business rule 13.5."""
    batch_id = _create_batch(client, company_headers, market_ref["verified"]).json()["id"]
    url = f"/api/v1/batches/{batch_id}/status"

    skipping = client.patch(url, json={"status": "completed"}, headers=company_headers)
    assert skipping.status_code == 409
    assert skipping.json()["code"] == "INVALID_BATCH_TRANSITION"

    assert client.patch(url, json={"status": "in_progress"}, headers=company_headers).status_code == 200
    done = client.patch(url, json={"status": "completed"}, headers=company_headers)
    assert done.status_code == 200
    assert done.json()["completed_at"] is not None

    back = client.patch(url, json={"status": "in_progress"}, headers=company_headers)
    assert back.status_code == 409


def test_batch_input_requires_an_accepted_offer(
    client: TestClient,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
    auth_headers,
) -> None:
    """Business rule 13.4: only bought material can be a listing-linked input."""
    from tests.conftest import SUPPLIER
    from tests.test_supply import publish_listing, sell_waste_to_company

    supplier_headers = auth_headers(SUPPLIER)

    def post_batch(listing_id: int, quantity_kg: float = 2000):
        return client.post(
            "/api/v1/batches",
            json={
                "process_type": "composting",
                "inputs": [
                    {
                        "category_id": market_ref["palm"],
                        "quantity_kg": quantity_kg,
                        "listing_id": listing_id,
                    }
                ],
            },
            headers=company_headers,
        )

    assert post_batch(9999).status_code == 404

    not_bought = publish_listing(client, supplier_headers, market_ref["palm"], quantity_kg=2000)
    refused = post_batch(not_bought["id"])
    assert refused.status_code == 409
    assert refused.json()["code"] == "LISTING_NOT_PURCHASED"

    deal = sell_waste_to_company(
        client, supplier_headers, company_headers, market_ref["palm"], quantity_kg=3000
    )
    accepted = post_batch(deal["listing_id"], quantity_kg=3000)
    assert accepted.status_code == 201, accepted.text
    created = accepted.json()
    assert created["batch_code"].startswith("DZ-")
    assert created["inputs"][0]["manual_entry"] is False


def test_batch_code_generator_is_sequential_per_year(db_session: Session) -> None:
    from app.routers.batches import next_batch_code

    assert next_batch_code(db_session, year=2026) == "DZ-2026-001"
    db_session.add(
        ProductionBatch(
            batch_code="DZ-2026-009",
            company_user_id=uuid.uuid4(),
            process_type="composting",
            warnings=[],
            suggestions=[],
            assumptions=[],
        )
    )
    db_session.commit()
    assert next_batch_code(db_session, year=2026) == "DZ-2026-010"
    assert next_batch_code(db_session, year=2027) == "DZ-2027-001"


# --------------------------------------------------------------------------- #
# services/storage.py — local fallback and the SRS 7 limits
# --------------------------------------------------------------------------- #
def test_storage_validates_pdf_type_and_size() -> None:
    storage.check_pdf(b"%PDF-1.7 fake", "application/pdf")  # passes

    with pytest.raises(ValueError, match="unsupported_type"):
        storage.check_pdf(b"%PDF-1.7", "image/png")
    with pytest.raises(ValueError, match="unsupported_type"):
        # A declared type is not evidence: the magic bytes decide.
        storage.check_pdf(b"not a pdf at all", "application/pdf")
    with pytest.raises(ValueError, match="too_large"):
        storage.check_pdf(b"%PDF-" + b"0" * storage.MAX_PDF_BYTES, "application/pdf")

    assert storage.MAX_PDF_BYTES == 10 * 1024 * 1024
    assert storage.MAX_IMAGE_BYTES == 5 * 1024 * 1024


def test_storage_local_fallback_writes_the_file(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(storage, "LOCAL_ROOT", tmp_path / "uploads")
    monkeypatch.setattr(storage, "using_supabase", lambda: False)

    key = storage.upload(storage.BUCKET_LAB_REPORTS, "dz-2026-001/report.pdf", b"%PDF-1.7", "application/pdf")
    assert key == "lab-reports/dz-2026-001/report.pdf"
    assert (tmp_path / "uploads" / key).read_bytes() == b"%PDF-1.7"
    assert storage.signed_url(storage.BUCKET_LAB_REPORTS, "dz-2026-001/report.pdf").startswith("/uploads/")

    storage.delete(storage.BUCKET_LAB_REPORTS, "dz-2026-001/report.pdf")
    assert not (tmp_path / "uploads" / key).exists()


def test_storage_object_names_are_sanitised() -> None:
    assert storage.safe_object_name("rapport labo (final).pdf") == "rapport-labo-final-.pdf"
    assert storage.safe_object_name("../../etc/passwd") == "etc-passwd"
    assert storage.safe_object_name("   ") == "file"


# --------------------------------------------------------------------------- #
# CA-7 — publish a product
# --------------------------------------------------------------------------- #
PDF_BYTES = b"%PDF-1.7\n1 0 obj\n<<>>\nendobj\ntrailer\n%%EOF\n"

PRODUCT_FORM = {
    "name": "Compost de Biskra lot 1",
    "product_class": "compost",
    "price_per_kg_dzd": "45",
    "stock_kg": "8000",
    "n_pct": "1.4",
    "p_pct": "0.6",
    "k_pct": "1.1",
    "organic_matter_pct": "38",
    "ph": "7.6",
    "ec_ds_m": "3.1",
    "lab_name": "Laboratoire exemple",
}


@pytest.fixture()
def local_storage(tmp_path, monkeypatch):
    """Keep uploads inside the test's tmp folder, never in backend/uploads/."""
    monkeypatch.setattr(storage, "LOCAL_ROOT", tmp_path / "uploads")
    monkeypatch.setattr(storage, "using_supabase", lambda: False)
    return tmp_path / "uploads"


def _completed_batch(client: TestClient, headers: dict[str, str], category_id: int) -> int:
    batch_id = _create_batch(client, headers, category_id).json()["id"]
    url = f"/api/v1/batches/{batch_id}/status"
    client.patch(url, json={"status": "in_progress"}, headers=headers)
    client.patch(url, json={"status": "completed"}, headers=headers)
    return batch_id


def _publish_product(
    client: TestClient, headers: dict[str, str], batch_id: int, **overrides
) -> object:
    form = {**PRODUCT_FORM, "batch_id": str(batch_id), **{k: str(v) for k, v in overrides.items()}}
    return client.post(
        "/api/v1/products",
        data=form,
        files={"lab_report": ("analyse.pdf", PDF_BYTES, "application/pdf")},
        headers=headers,
    )


def test_ca7_publish_product_sheet_with_lab_badge_and_passport(
    client: TestClient,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    """CA-7: sheet with composition, laboratory badge and passport link."""
    batch_id = _completed_batch(client, company_headers, market_ref["verified"])
    response = _publish_product(client, company_headers, batch_id)
    assert response.status_code == 201, response.text
    body = response.json()

    assert body["batch_code"].startswith("DZ-")
    assert body["passport_slug"].startswith(body["batch_code"].lower())
    assert body["passport_path"] == f"/api/v1/passport/{body['passport_slug']}"
    assert body["composition"] == {
        "n_pct": 1.4,
        "p_pct": 0.6,
        "k_pct": 1.1,
        "organic_matter_pct": 38.0,
        "ph": 7.6,
        "ec_ds_m": 3.1,
    }
    # Business rule 5: unverified until an admin says otherwise.
    assert body["lab_verified"] is False
    assert body["lab"] == {"name": "Laboratoire exemple", "verified": False, "verified_at": None}
    assert body["company_name"] == "Exemple Compost"
    assert body["wilaya"] == "Biskra"

    # The report really landed in storage.
    stored = list((local_storage / "lab-reports").rglob("*.pdf"))
    assert len(stored) == 1 and stored[0].read_bytes() == PDF_BYTES

    sheet = client.get(f"/api/v1/products/{body['id']}", headers=company_headers)
    assert sheet.status_code == 200
    assert sheet.json()["name"] == "Compost de Biskra lot 1"


def test_product_needs_a_completed_batch(
    client: TestClient,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    """Business rule 5."""
    batch_id = _create_batch(client, company_headers, market_ref["verified"]).json()["id"]
    response = _publish_product(client, company_headers, batch_id)
    assert response.status_code == 409
    assert response.json()["code"] == "BATCH_NOT_COMPLETED"
    assert "terminé" in response.json()["detail"]


def test_product_upload_rejects_non_pdf_and_oversized_files(
    client: TestClient,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    batch_id = _completed_batch(client, company_headers, market_ref["verified"])
    form = {**PRODUCT_FORM, "batch_id": str(batch_id)}

    not_pdf = client.post(
        "/api/v1/products",
        data=form,
        files={"lab_report": ("photo.png", b"\x89PNG\r\n\x1a\n", "image/png")},
        headers=company_headers,
    )
    assert not_pdf.status_code == 415
    assert not_pdf.json()["code"] == "UNSUPPORTED_MEDIA_TYPE"

    too_big = client.post(
        "/api/v1/products",
        data=form,
        files={
            "lab_report": (
                "gros.pdf",
                b"%PDF-" + b"0" * storage.MAX_PDF_BYTES,
                "application/pdf",
            )
        },
        headers=company_headers,
    )
    assert too_big.status_code == 413
    assert too_big.json()["code"] == "FILE_TOO_LARGE"


def test_product_ownership_and_updates(
    client: TestClient,
    auth_headers,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    batch_id = _completed_batch(client, company_headers, market_ref["verified"])
    product_id = _publish_product(client, company_headers, batch_id).json()["id"]
    other = auth_headers(COMPANY_B)

    assert client.patch(
        f"/api/v1/products/{product_id}", json={"price_per_kg_dzd": 50}, headers=other
    ).status_code == 403

    updated = client.patch(
        f"/api/v1/products/{product_id}",
        json={"price_per_kg_dzd": 50, "stock_kg": 7000},
        headers=company_headers,
    )
    assert updated.status_code == 200
    assert (updated.json()["price_per_kg_dzd"], updated.json()["stock_kg"]) == (50.0, 7000.0)

    # A company cannot publish from someone else's batch.
    assert _publish_product(client, other, batch_id).status_code == 403


def test_product_catalog_filters(
    client: TestClient,
    buyer_headers: dict[str, str],
    company_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    batch_id = _completed_batch(client, company_headers, market_ref["verified"])
    _publish_product(client, company_headers, batch_id, name="Compost A", ec_ds_m=3.1)
    second_batch = _completed_batch(client, company_headers, market_ref["verified"])
    _publish_product(
        client,
        company_headers,
        second_batch,
        name="Amendement B",
        product_class="amendment",
        price_per_kg_dzd=90,
        ec_ds_m=7.5,
    )

    catalog = client.get("/api/v1/products", headers=buyer_headers).json()
    assert catalog["total"] == 2
    assert set(catalog) == {"items", "total", "page", "page_size"}

    by_class = client.get("/api/v1/products?class=amendment", headers=buyer_headers).json()
    assert [p["name"] for p in by_class["items"]] == ["Amendement B"]

    by_price = client.get("/api/v1/products?max_price=50", headers=buyer_headers).json()
    assert [p["name"] for p in by_price["items"]] == ["Compost A"]

    by_wilaya = client.get("/api/v1/products?wilaya=Biskra", headers=buyer_headers).json()
    assert by_wilaya["total"] == 2
    elsewhere = client.get("/api/v1/products?wilaya=Tizi Ouzou", headers=buyer_headers)
    assert elsewhere.json()["total"] == 0
    unknown_wilaya = client.get("/api/v1/products?wilaya=Atlantide", headers=buyer_headers)
    assert unknown_wilaya.status_code == 422

    # A product too saline for a sensitive crop is left out (IA-4).
    for_tomato = client.get("/api/v1/products?crop=tomato", headers=buyer_headers).json()
    assert for_tomato["total"] == 0
    for_date_palm = client.get("/api/v1/products?crop=date_palm", headers=buyer_headers).json()
    assert for_date_palm["total"] == 2
    unknown_crop = client.get("/api/v1/products?crop=banana", headers=buyer_headers)
    assert unknown_crop.status_code == 422
    assert unknown_crop.json()["code"] == "UNKNOWN_CROP"


def test_admin_verifies_the_lab_report(
    client: TestClient,
    db_session: Session,
    company_headers: dict[str, str],
    buyer_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    """RF-M2 / business rule 5."""
    batch_id = _completed_batch(client, company_headers, market_ref["verified"])
    product_id = _publish_product(client, company_headers, batch_id).json()["id"]

    # A buyer may not verify anything.
    refused = client.patch(
        f"/api/v1/admin/products/{product_id}/verify-lab",
        json={"verified": True},
        headers=buyer_headers,
    )
    assert refused.status_code == 403

    admin_headers = _make_admin(client, db_session)
    verified = client.patch(
        f"/api/v1/admin/products/{product_id}/verify-lab",
        json={"verified": True},
        headers=admin_headers,
    )
    assert verified.status_code == 200, verified.text
    assert verified.json()["lab_verified"] is True
    assert verified.json()["lab"]["verified_at"] is not None

    taken_back = client.patch(
        f"/api/v1/admin/products/{product_id}/verify-lab",
        json={"verified": False},
        headers=admin_headers,
    )
    assert taken_back.json()["lab_verified"] is False

    missing = client.patch(
        "/api/v1/admin/products/4242/verify-lab", json={"verified": True}, headers=admin_headers
    )
    assert missing.status_code == 404


def _make_admin(client: TestClient, db_session: Session) -> dict[str, str]:
    """Register a farmer, then promote it: admin is never self-service (RF-T1)."""
    account = {
        "email": "admin@ghalla.dz",
        "password": "motdepasse123",
        "role": "farmer",
        "full_name": "Admin GHALLA",
    }
    client.post("/api/v1/auth/register", json=account)
    user = db_session.execute(
        select(User).where(User.email == account["email"])
    ).scalar_one()
    user.role = UserRole.admin
    db_session.commit()
    token = client.post(
        "/api/v1/auth/login",
        json={"email": account["email"], "password": account["password"]},
    ).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


# --------------------------------------------------------------------------- #
# CA-10 / CA-13 — the batch passport, without an account
# --------------------------------------------------------------------------- #
def test_ca10_ca13_passport_is_public_and_shows_the_five_stages(
    client: TestClient,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    """CA-10 and CA-13: DZ-YYYY-NNN, the five stages, lab status, no account."""
    batch_id = _completed_batch(client, company_headers, market_ref["verified"])
    client.post(
        f"/api/v1/batches/{batch_id}/records",
        json={"step": "Mixing and piling"},
        headers=company_headers,
    )
    published = _publish_product(client, company_headers, batch_id).json()

    # No Authorization header at all.
    response = client.get(f"/api/v1/passport/{published['passport_slug']}")
    assert response.status_code == 200, response.text
    body = response.json()

    assert body["batch_code"] == published["batch_code"]
    assert body["batch_code"].startswith(f"DZ-{dt.date.today().year}-")
    # The five stages of SRS section 12, in order.
    assert list(body)[:7] == [
        "batch_code",
        "product",
        "class",
        "origin",
        "collection",
        "transformation",
        "quality",
    ]
    assert body["class"] == "compost"
    assert body["origin"][0]["category"] == "olive_pomace"
    assert body["origin"][0]["month"] == dt.date.today().strftime("%Y-%m")
    assert body["collection"][0]["quantity_kg"] == 500.0
    assert body["transformation"]["company"] == "Exemple Compost"
    assert body["transformation"]["process"] == "composting"
    assert [s["step"] for s in body["transformation"]["steps"]] == ["Mixing and piling"]
    assert body["quality"]["lab"] == {
        "name": "Laboratoire exemple",
        "verified": False,
        "verified_at": None,
    }
    assert body["quality"]["composition"]["organic_matter_pct"] == 38.0
    # Nothing is sold yet.
    assert body["destination"] is None


def test_passport_carries_no_personal_data(
    client: TestClient,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    """SRS 12: supplier masked, buyer reduced to a wilaya and a date."""
    batch_id = _completed_batch(client, company_headers, market_ref["verified"])
    published = _publish_product(client, company_headers, batch_id).json()
    raw = client.get(f"/api/v1/passport/{published['passport_slug']}").text

    assert "masked" in raw
    for personal in ("Manager", "contact@exemple-compost.dz", "Amina", "+213"):
        assert personal not in raw


def test_unknown_passport_is_404(client: TestClient) -> None:
    missing = client.get("/api/v1/passport/dz-2026-999-aaaaaa")
    assert missing.status_code == 404
    assert missing.json()["code"] == "NOT_FOUND"


# --------------------------------------------------------------------------- #
# IA-4 advisor, as pure functions
# --------------------------------------------------------------------------- #
def _facts(product_id: int, **overrides) -> advisor.ProductFacts:
    base = {
        "product_id": product_id,
        "name": f"Produit {product_id}",
        "product_class": "compost",
        "price_per_kg_dzd": 45.0,
        "stock_kg": 1000.0,
        "n_pct": 1.4,
        "p_pct": 0.6,
        "k_pct": 1.1,
        "organic_matter_pct": 38.0,
        "ph": 7.6,
        "ec_ds_m": 2.0,
        "lab_verified": True,
        "wilaya": "Biskra",
    }
    base.update(overrides)
    return advisor.ProductFacts(**base)


def test_crop_rules_are_unverified_reference_data() -> None:
    """SRS 7 and 19: crop values are not sourced yet, so never claimed."""
    assert set(advisor.CROP_RULES) == {"date_palm", "olive", "tomato", "potato", "cereals"}
    for rule in advisor.CROP_RULES.values():
        assert rule.verified is False
        assert rule.source is None
    # Salt-sensitive crops have the lower thresholds.
    assert advisor.CROP_RULES["potato"].salinity_threshold_ec_ds_m < (
        advisor.CROP_RULES["date_palm"].salinity_threshold_ec_ds_m
    )
    assert advisor.crop_rule("unheard-of") is advisor.DEFAULT_CROP_RULE


def test_salinity_is_considered_and_soil_lowers_the_headroom() -> None:
    tomato = advisor.crop_rule("tomato")
    assert advisor.salinity_is_risky(3.1, tomato) is True
    assert advisor.salinity_is_risky(1.0, tomato) is False
    # An already saline soil makes a borderline product risky.
    saline = advisor.SoilValues(ec_ds_m=2.0)
    assert advisor.salinity_is_risky(1.0, tomato, saline) is True


def test_score_gives_reasons_both_ways_and_never_a_dose() -> None:
    advice = advisor.score_product(
        _facts(1, n_pct=0.2, organic_matter_pct=38.0, ec_ds_m=1.0, lab_verified=False),
        advisor.crop_rule("olive"),
        advisor.SoilValues(ph=7.8, ec_ds_m=1.2, organic_matter_pct=1.1, from_lab_test=True),
    )
    assert advice.reasons_for  # organic matter on a poor soil
    assert any("azote" in reason.lower() for reason in advice.reasons_against)
    assert advisor.FLAG_LAB_NOT_VERIFIED in advice.flags
    assert advisor.FLAG_CROP_REFERENCE_UNVERIFIED in advice.flags
    assert 0.0 <= advice.score <= 1.0

    text = advisor.template_explanation(advice)
    assert "Aucune dose" in text
    assert "sûr" not in text.lower() and "validé" not in text.lower()


def test_unknown_soil_is_flagged_not_guessed() -> None:
    advice = advisor.score_product(_facts(1), advisor.crop_rule("olive"), advisor.SoilValues())
    assert advisor.FLAG_SOIL_UNKNOWN in advice.flags


def test_unverified_product_can_never_rank_first() -> None:
    """IA-4 / CA-8: even with the best score, it is moved behind a verified one."""
    best_unverified = _facts(1, organic_matter_pct=45.0, n_pct=2.5, lab_verified=False)
    weaker_verified = _facts(2, organic_matter_pct=12.0, n_pct=0.3, lab_verified=True)
    ranked = advisor.rank_products([best_unverified, weaker_verified], advisor.crop_rule("olive"))

    assert ranked[0].product.product_id == 2
    assert ranked[0].product.lab_verified is True
    assert ranked[1].product.product_id == 1
    # The ranking did not rewrite the scores to get there.
    assert ranked[1].score > ranked[0].score


def test_all_unverified_products_still_rank(the_crop="olive") -> None:
    ranked = advisor.rank_products(
        [_facts(1, lab_verified=False), _facts(2, lab_verified=False)],
        advisor.crop_rule(the_crop),
    )
    assert [a.product.product_id for a in ranked] == [1, 2]
    assert all(advisor.FLAG_LAB_NOT_VERIFIED in a.flags for a in ranked)


def test_price_and_origin_only_break_ties() -> None:
    """Business rule 13.9."""
    cheap_far = _facts(1, price_per_kg_dzd=20.0, wilaya="Tizi Ouzou")
    dear_local = _facts(2, price_per_kg_dzd=90.0, wilaya="Biskra")
    ranked = advisor.rank_products(
        [cheap_far, dear_local], advisor.crop_rule("olive"), buyer_wilaya="Biskra"
    )
    # Same agronomic score, so local origin wins the tie, not the price.
    assert ranked[0].score == ranked[1].score
    assert ranked[0].product.product_id == 2

    # Without a local product, the cheaper one wins the tie.
    ranked_no_local = advisor.rank_products(
        [_facts(1, price_per_kg_dzd=90.0, wilaya=None), _facts(2, price_per_kg_dzd=20.0, wilaya=None)],
        advisor.crop_rule("olive"),
    )
    assert ranked_no_local[0].product.product_id == 2

    # A better agronomic fit beats a cheaper, more local product.
    strong_far = _facts(1, n_pct=2.5, organic_matter_pct=45.0, price_per_kg_dzd=90.0, wilaya=None)
    weak_local = _facts(2, n_pct=0.1, organic_matter_pct=2.0, price_per_kg_dzd=10.0, wilaya="Biskra")
    ranked_quality = advisor.rank_products(
        [strong_far, weak_local], advisor.crop_rule("tomato"), buyer_wilaya="Biskra"
    )
    assert ranked_quality[0].product.product_id == 1


def test_llm_output_is_rejected_when_it_invents_numbers(monkeypatch) -> None:
    """SRS 6: the LLM may only reword, never add a number."""
    advice = advisor.score_product(_facts(1), advisor.crop_rule("olive"), advisor.SoilValues())
    template = advisor.template_explanation(advice)

    # Not configured -> template, no call attempted.
    monkeypatch.setattr(advisor.settings, "GEMINI_API_KEY", "")
    assert advisor.reword(advice, "olive") == template

    monkeypatch.setattr(advisor.settings, "GEMINI_API_KEY", "test-key")

    # A rewrite that introduces "250 kg" is refused: the number is not a fact.
    monkeypatch.setattr(
        advisor, "_call_llm", lambda prompt: "Apply 250 kg per hectare of this compost."
    )
    assert advisor.reword(advice, "olive") == template

    # A rewrite that says the product is "validated" is refused too.
    monkeypatch.setattr(advisor, "_call_llm", lambda prompt: "This compost is validated.")
    assert advisor.reword(advice, "olive") == template

    # An AI failure falls back silently (CA-3).
    def _boom(prompt):
        raise RuntimeError("API unreachable from Algeria")

    monkeypatch.setattr(advisor, "_call_llm", _boom)
    assert advisor.reword(advice, "olive") == template

    # A faithful rewrite is kept.
    faithful = "This compost improves soil organic matter but does not cover nitrogen needs."
    monkeypatch.setattr(advisor, "_call_llm", lambda prompt: faithful)
    assert advisor.reword(advice, "olive") == faithful


def test_number_extraction_helper() -> None:
    assert advisor._extract_numbers("EC 3.1 dS/m and 45 DZD") == {"3.1", "45"}
    assert advisor._extract_numbers("no digits here") == set()


# --------------------------------------------------------------------------- #
# 10.7 — PUT / GET /soil
# --------------------------------------------------------------------------- #
def test_soil_profile_is_saved_and_read_back(
    client: TestClient, buyer_headers: dict[str, str], company_headers: dict[str, str]
) -> None:
    assert client.get("/api/v1/soil", headers=buyer_headers).status_code == 404

    saved = client.put(
        "/api/v1/soil",
        json={
            "wilaya": "Tizi Ouzou",
            "ph": 7.8,
            "ec_ds_m": 1.2,
            "organic_matter_pct": 1.1,
            "texture": "limoneuse",
            "from_lab_test": True,
        },
        headers=buyer_headers,
    )
    assert saved.status_code == 200, saved.text
    assert saved.json()["wilaya"] == "Tizi Ouzou"
    assert saved.json()["from_lab_test"] is True

    again = client.get("/api/v1/soil", headers=buyer_headers).json()
    assert (again["ph"], again["ec_ds_m"], again["organic_matter_pct"]) == (7.8, 1.2, 1.1)

    # Unknown values stay unknown (RF-A1), and PUT replaces the profile.
    cleared = client.put("/api/v1/soil", json={"wilaya": "Biskra"}, headers=buyer_headers)
    assert cleared.json()["ph"] is None
    assert cleared.json()["texture"] is None

    # Soil belongs to buyers.
    assert client.put("/api/v1/soil", json={}, headers=company_headers).status_code == 403
    assert client.get("/api/v1/soil").status_code == 401


def test_soil_rejects_impossible_values(client: TestClient, buyer_headers: dict[str, str]) -> None:
    bad = client.put("/api/v1/soil", json={"ph": 20}, headers=buyer_headers)
    assert bad.status_code == 422
    assert bad.json()["code"] == "VALIDATION_ERROR"


# --------------------------------------------------------------------------- #
# CA-8 — POST /ai/advise-fertilizer
# --------------------------------------------------------------------------- #
def test_ca8_recommendation_ranks_with_reasons_and_never_puts_unverified_first(
    client: TestClient,
    db_session: Session,
    company_headers: dict[str, str],
    buyer_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    """CA-8: ranking with reasons for and against; unverified never first."""
    strong_batch = _completed_batch(client, company_headers, market_ref["verified"])
    strong = _publish_product(
        client,
        company_headers,
        strong_batch,
        name="Compost riche",
        n_pct=2.5,
        organic_matter_pct=45,
        ec_ds_m=1.0,
    ).json()

    weak_batch = _completed_batch(client, company_headers, market_ref["verified"])
    weak = _publish_product(
        client,
        company_headers,
        weak_batch,
        name="Amendement pauvre",
        product_class="amendment",
        n_pct=0.2,
        organic_matter_pct=8,
        ec_ds_m=1.0,
    ).json()

    # The weaker product is the only one with a verified report.
    admin_headers = _make_admin(client, db_session)
    client.patch(
        f"/api/v1/admin/products/{weak['id']}/verify-lab",
        json={"verified": True},
        headers=admin_headers,
    )

    response = client.post(
        "/api/v1/ai/advise-fertilizer",
        json={
            "crop_code": "olive",
            "wilaya": "Tizi Ouzou",
            "stage": "vegetative",
            "irrigation": "drip",
            "soil": {"ph": 7.8, "ec_ds_m": 1.2, "organic_matter_pct": 1.1, "from_lab_test": True},
        },
        headers=buyer_headers,
    )
    assert response.status_code == 200, response.text
    advice = response.json()
    assert len(advice) == 2

    first, second = advice
    assert first["product_id"] == weak["id"]
    assert first["lab_verified"] is True
    assert second["product_id"] == strong["id"]
    assert second["score"] > first["score"]  # scores were not rewritten

    assert advisor.FLAG_LAB_NOT_VERIFIED in second["flags"]
    assert any("azote" in reason.lower() for reason in first["reasons_against"])
    assert first["reasons_for"]
    assert first["role"] == "amendment"
    assert advisor.FLAG_CROP_REFERENCE_UNVERIFIED in first["flags"]
    for item in advice:
        # `explanation` is the LLM's paraphrase when a key is configured, so it
        # is not a string to pin: the no-dose promise is asserted on the
        # template, which the engine always produces, and on `disclaimer`,
        # which the API sets itself.
        assert "étiquette" in item["explanation"].lower()
        assert "suggestion à vérifier" in item["disclaimer"].lower()
        assert "aucune dose" in item["disclaimer"].lower()


def test_advise_uses_the_saved_soil_when_none_is_sent(
    client: TestClient,
    company_headers: dict[str, str],
    buyer_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    batch_id = _completed_batch(client, company_headers, market_ref["verified"])
    _publish_product(client, company_headers, batch_id, ec_ds_m=1.0)

    without_profile = client.post(
        "/api/v1/ai/advise-fertilizer", json={"crop_code": "olive"}, headers=buyer_headers
    ).json()
    assert advisor.FLAG_SOIL_UNKNOWN in without_profile[0]["flags"]

    client.put(
        "/api/v1/soil",
        json={"ph": 7.8, "ec_ds_m": 0.5, "organic_matter_pct": 1.0},
        headers=buyer_headers,
    )
    with_profile = client.post(
        "/api/v1/ai/advise-fertilizer", json={"crop_code": "olive"}, headers=buyer_headers
    ).json()
    assert "soil values unknown: recommendation less precise" not in with_profile[0]["flags"]


def test_advise_rejects_unknown_crop_and_other_roles(
    client: TestClient, buyer_headers: dict[str, str], company_headers: dict[str, str]
) -> None:
    unknown = client.post(
        "/api/v1/ai/advise-fertilizer", json={"crop_code": "banana"}, headers=buyer_headers
    )
    assert unknown.status_code == 422
    assert unknown.json()["code"] == "UNKNOWN_CROP"

    forbidden = client.post(
        "/api/v1/ai/advise-fertilizer", json={"crop_code": "olive"}, headers=company_headers
    )
    assert forbidden.status_code == 403

    empty = client.post(
        "/api/v1/ai/advise-fertilizer", json={"crop_code": "olive"}, headers=buyer_headers
    )
    assert empty.status_code == 200 and empty.json() == []


def test_out_of_stock_products_are_not_recommended(
    client: TestClient,
    company_headers: dict[str, str],
    buyer_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> None:
    batch_id = _completed_batch(client, company_headers, market_ref["verified"])
    product_id = _publish_product(client, company_headers, batch_id, ec_ds_m=1.0).json()["id"]
    client.patch(
        f"/api/v1/products/{product_id}", json={"stock_kg": 0}, headers=company_headers
    )
    advice = client.post(
        "/api/v1/ai/advise-fertilizer", json={"crop_code": "olive"}, headers=buyer_headers
    ).json()
    assert advice == []


# --------------------------------------------------------------------------- #
# CA-9 — orders, stock and totals
# --------------------------------------------------------------------------- #
@pytest.fixture()
def product_on_sale(
    client: TestClient,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
    local_storage,
) -> dict:
    """A published product with 8000 kg in stock at 45 DZD/kg."""
    batch_id = _completed_batch(client, company_headers, market_ref["verified"])
    return _publish_product(client, company_headers, batch_id).json()


def test_ca9_order_above_stock_is_refused_with_a_clear_message(
    client: TestClient, buyer_headers: dict[str, str], product_on_sale: dict
) -> None:
    """CA-9: 409 refusal with a clear message (business rule 7)."""
    response = client.post(
        "/api/v1/orders",
        json={"product_id": product_on_sale["id"], "quantity_kg": 9000},
        headers=buyer_headers,
    )
    assert response.status_code == 409
    body = response.json()
    assert body["code"] == "INSUFFICIENT_STOCK"
    assert "8000 kg sont disponibles" in body["detail"]
    assert "9000 kg" in body["detail"]


def test_order_total_is_computed_server_side(
    client: TestClient, buyer_headers: dict[str, str], product_on_sale: dict
) -> None:
    """Business rule 8: a client-sent total is ignored."""
    response = client.post(
        "/api/v1/orders",
        json={"product_id": product_on_sale["id"], "quantity_kg": 200, "total_dzd": 1},
        headers=buyer_headers,
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["status"] == "placed"
    assert body["price_per_kg_dzd"] == 45.0
    assert body["total_dzd"] == 9000.0


def test_stock_moves_at_confirmation_and_comes_back_on_cancel(
    client: TestClient,
    buyer_headers: dict[str, str],
    company_headers: dict[str, str],
    product_on_sale: dict,
) -> None:
    """Business rule 7."""
    product_url = f"/api/v1/products/{product_on_sale['id']}"
    order_id = client.post(
        "/api/v1/orders",
        json={"product_id": product_on_sale["id"], "quantity_kg": 3000},
        headers=buyer_headers,
    ).json()["id"]

    # Placing an order does not move stock.
    assert client.get(product_url, headers=buyer_headers).json()["stock_kg"] == 8000.0

    confirmed = client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "confirmed"}, headers=company_headers
    )
    assert confirmed.status_code == 200, confirmed.text
    assert confirmed.json()["confirmed_at"] is not None
    assert client.get(product_url, headers=buyer_headers).json()["stock_kg"] == 5000.0

    cancelled = client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "cancelled"}, headers=company_headers
    )
    assert cancelled.status_code == 200
    assert client.get(product_url, headers=buyer_headers).json()["stock_kg"] == 8000.0


def test_stock_is_rechecked_at_confirmation(
    client: TestClient,
    buyer_headers: dict[str, str],
    company_headers: dict[str, str],
    product_on_sale: dict,
) -> None:
    """Two orders fit the stock separately, not together."""
    first = client.post(
        "/api/v1/orders",
        json={"product_id": product_on_sale["id"], "quantity_kg": 5000},
        headers=buyer_headers,
    ).json()["id"]
    second = client.post(
        "/api/v1/orders",
        json={"product_id": product_on_sale["id"], "quantity_kg": 5000},
        headers=buyer_headers,
    ).json()["id"]

    assert client.patch(
        f"/api/v1/orders/{first}/status", json={"status": "confirmed"}, headers=company_headers
    ).status_code == 200
    refused = client.patch(
        f"/api/v1/orders/{second}/status", json={"status": "confirmed"}, headers=company_headers
    )
    assert refused.status_code == 409
    assert refused.json()["code"] == "INSUFFICIENT_STOCK"


def test_order_status_transitions_are_checked(
    client: TestClient,
    buyer_headers: dict[str, str],
    company_headers: dict[str, str],
    product_on_sale: dict,
) -> None:
    order_id = client.post(
        "/api/v1/orders",
        json={"product_id": product_on_sale["id"], "quantity_kg": 100},
        headers=buyer_headers,
    ).json()["id"]
    url = f"/api/v1/orders/{order_id}/status"

    skipping = client.patch(url, json={"status": "delivered"}, headers=company_headers)
    assert skipping.status_code == 409
    assert skipping.json()["code"] == "INVALID_ORDER_TRANSITION"

    client.patch(url, json={"status": "confirmed"}, headers=company_headers)
    assert client.patch(url, json={"status": "delivered"}, headers=company_headers).status_code == 200
    final = client.patch(url, json={"status": "cancelled"}, headers=company_headers)
    assert final.status_code == 409


def test_buyer_can_cancel_only_before_confirmation(
    client: TestClient,
    buyer_headers: dict[str, str],
    company_headers: dict[str, str],
    product_on_sale: dict,
) -> None:
    def _place(kg: float) -> int:
        return client.post(
            "/api/v1/orders",
            json={"product_id": product_on_sale["id"], "quantity_kg": kg},
            headers=buyer_headers,
        ).json()["id"]

    early = _place(100)
    cancelled = client.patch(f"/api/v1/orders/{early}/cancel", headers=buyer_headers)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"

    late = _place(100)
    client.patch(
        f"/api/v1/orders/{late}/status", json={"status": "confirmed"}, headers=company_headers
    )
    too_late = client.patch(f"/api/v1/orders/{late}/cancel", headers=buyer_headers)
    assert too_late.status_code == 409
    assert too_late.json()["code"] == "ORDER_ALREADY_CONFIRMED"


def test_orders_are_visible_to_their_actors_only(
    client: TestClient,
    auth_headers,
    buyer_headers: dict[str, str],
    company_headers: dict[str, str],
    product_on_sale: dict,
) -> None:
    order_id = client.post(
        "/api/v1/orders",
        json={"product_id": product_on_sale["id"], "quantity_kg": 100},
        headers=buyer_headers,
    ).json()["id"]

    assert client.get(f"/api/v1/orders/{order_id}", headers=buyer_headers).status_code == 200
    assert client.get(f"/api/v1/orders/{order_id}", headers=company_headers).status_code == 200

    other_company = auth_headers(COMPANY_B)
    assert client.get(f"/api/v1/orders/{order_id}", headers=other_company).status_code == 403
    assert client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "confirmed"}, headers=other_company
    ).status_code == 403

    mine_buyer = client.get("/api/v1/orders/mine", headers=buyer_headers).json()
    assert mine_buyer["total"] == 1
    mine_company = client.get("/api/v1/orders/mine", headers=company_headers).json()
    assert mine_company["total"] == 1
    assert client.get("/api/v1/orders/mine", headers=other_company).json()["total"] == 0
    assert client.get(
        "/api/v1/orders/mine?status=confirmed", headers=buyer_headers
    ).json()["total"] == 0

    assert client.get("/api/v1/orders/4242", headers=buyer_headers).status_code == 404
    assert client.post("/api/v1/orders", json={"product_id": 1, "quantity_kg": 1}).status_code == 401


def test_order_on_a_missing_product_is_404(
    client: TestClient, buyer_headers: dict[str, str]
) -> None:
    response = client.post(
        "/api/v1/orders", json={"product_id": 4242, "quantity_kg": 10}, headers=buyer_headers
    )
    assert response.status_code == 404


def test_passport_destination_appears_once_an_order_is_confirmed(
    client: TestClient,
    buyer_headers: dict[str, str],
    company_headers: dict[str, str],
    product_on_sale: dict,
) -> None:
    """SRS 12.5: destination is a wilaya and a date, with no personal data."""
    order_id = client.post(
        "/api/v1/orders",
        json={"product_id": product_on_sale["id"], "quantity_kg": 200},
        headers=buyer_headers,
    ).json()["id"]
    client.patch(
        f"/api/v1/orders/{order_id}/status", json={"status": "confirmed"}, headers=company_headers
    )

    passport = client.get(f"/api/v1/passport/{product_on_sale['passport_slug']}").json()
    assert passport["destination"]["wilaya"] == "Tizi Ouzou"
    assert passport["destination"]["date"] == dt.date.today().isoformat()


# --------------------------------------------------------------------------- #
# IA-7 impact, as pure functions (SRS 14)
# --------------------------------------------------------------------------- #
ROAD_FACTOR = impact_engine.Factor(
    code="road_transport", value=0.4, unit="kg CO2e per t.km", source=None, verified=False
)


def test_waste_diverted_counts_only_burned_and_dumped() -> None:
    assert impact_engine.waste_diverted_kg(4000, "burned") == 4000.0
    assert impact_engine.waste_diverted_kg(4000, "dumped") == 4000.0
    for ignored in ("spread", "other", "unknown", None, "nonsense"):
        assert impact_engine.waste_diverted_kg(4000, ignored) == 0.0


def test_transport_emissions_formula() -> None:
    # 38.2 km x 4 t x 0.4 = 61.1 kg CO2e
    assert impact_engine.transport_co2e_kg(38.2, 4000, ROAD_FACTOR) == 61.12


def test_ca12_impact_report_without_verified_composition() -> None:
    """CA-12: quantities, transport and assumption notes; substitution null."""
    facts = impact_engine.TransactionFacts(
        offer_id=31,
        quantity_kg=4000,
        disposal_method="burned",
        distance_km=38.2,
        batch_code="DZ-2026-001",
        product_mass_kg=3000,
        composition_verified=False,
        n_pct=1.4,
    )
    result = impact_engine.compute_impact(facts, ROAD_FACTOR)

    assert result.waste_valorised_kg == 4000.0
    assert result.waste_diverted_kg == 4000.0
    assert result.disposal_method_declared == "burned"
    assert result.transport_co2e_kg == 61.12
    assert result.factor_source == "à fournir"
    assert result.substitution is None
    assert impact_engine.NOTE_NO_SUBSTITUTION in result.notes
    assert impact_engine.NOTE_INDICATIVE in result.notes
    assert impact_engine.NOTE_DISPOSAL_DECLARATIVE in result.notes
    assert any("distance x mass" in a for a in result.assumptions)
    assert result.factors_version == impact_engine.FACTORS_VERSION


def test_impact_substitution_only_with_a_verified_composition() -> None:
    facts = impact_engine.TransactionFacts(
        offer_id=32,
        quantity_kg=4000,
        disposal_method="dumped",
        distance_km=10,
        product_mass_kg=2000,
        composition_verified=True,
        n_pct=1.4,
        p_pct=0.6,
        k_pct=None,
    )
    result = impact_engine.compute_impact(facts, ROAD_FACTOR)
    assert result.substitution == {
        "n_kg": 28.0,
        "p_kg": 12.0,
        "k_kg": None,
        "basis": (
            "Nutriments contenus dans 2000 kg de produit attribués à ce lot, d'après "
            "l'analyse de laboratoire vérifiée. Ce n'est pas une dose d'application."
        ),
    }
    assert impact_engine.NOTE_NO_SUBSTITUTION not in result.notes
    assert any("aucun facteur de rendement" in a for a in result.assumptions)

    # Verified, but nothing published yet -> still no claim.
    no_mass = impact_engine.compute_impact(
        impact_engine.TransactionFacts(
            offer_id=33, quantity_kg=100, composition_verified=True, product_mass_kg=None
        ),
        ROAD_FACTOR,
    )
    assert no_mass.substitution is None
    assert impact_engine.NOTE_NO_PRODUCT_MASS in no_mass.notes


def test_impact_without_a_factor_or_distance_leaves_transport_empty() -> None:
    facts = impact_engine.TransactionFacts(offer_id=34, quantity_kg=1000, distance_km=20)
    no_factor = impact_engine.compute_impact(facts, None)
    assert no_factor.transport_co2e_kg is None
    assert impact_engine.NOTE_NO_FACTOR in no_factor.notes

    no_distance = impact_engine.compute_impact(
        impact_engine.TransactionFacts(offer_id=35, quantity_kg=1000), ROAD_FACTOR
    )
    assert no_distance.transport_co2e_kg is None
    assert impact_engine.NOTE_NO_DISTANCE in no_distance.notes


def test_verified_factor_drops_the_indicative_note_once() -> None:
    sourced = impact_engine.Factor(
        code="road_transport",
        value=0.35,
        unit="kg CO2e per t.km",
        source="Official factor, 2026, p. 12",
        verified=True,
    )
    result = impact_engine.compute_impact(
        impact_engine.TransactionFacts(offer_id=36, quantity_kg=1000, distance_km=10), sourced
    )
    assert result.factor_source == "Official factor, 2026, p. 12"
    # Still appended once at the end: these remain estimates.
    assert result.notes.count(impact_engine.NOTE_INDICATIVE) == 1


# --------------------------------------------------------------------------- #
# 10.8 — the impact endpoints
# --------------------------------------------------------------------------- #
def _store_impact(
    db: Session,
    offer_id: int,
    *,
    supplier_user_id=None,
    company_user_id=None,
    wilaya_id: int | None = 7,
    category_code: str = "date_palm_residue",
    quantity_kg: float = 4000,
    disposal_method: str = "burned",
    distance_km: float = 38.2,
) -> ImpactRecord:
    """Store one impact record through the production code path."""
    from app.routers.impact import build_impact_record

    return build_impact_record(
        db,
        impact_engine.TransactionFacts(
            offer_id=offer_id,
            quantity_kg=quantity_kg,
            disposal_method=disposal_method,
            distance_km=distance_km,
        ),
        supplier_user_id=supplier_user_id,
        company_user_id=company_user_id,
        wilaya_id=wilaya_id,
        category_code=category_code,
    )


def test_impact_offer_report_is_409_until_a_transaction_is_recorded(
    client: TestClient, company_headers: dict[str, str]
) -> None:
    """Business rule 11: no report before the transaction is complete."""
    response = client.get("/api/v1/impact/offers/31", headers=company_headers)
    assert response.status_code == 409
    assert response.json()["code"] == "TRANSACTION_NOT_COMPLETED"
    assert "13.11" in response.json()["detail"]


def test_ca12_impact_report_end_to_end(
    client: TestClient,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
    auth_headers,
) -> None:
    """CA-12: complete a transaction, then open its impact report.

    The full chain: listing, offer, acceptance, collection, then a batch using
    that listing. The collection is `collected` first, so the batch is the
    second of the two events of business rule 13.11 and builds the report.
    """
    from tests.conftest import SUPPLIER
    from tests.test_supply import sell_waste_to_company

    supplier_headers = auth_headers(SUPPLIER)
    deal = sell_waste_to_company(
        client,
        supplier_headers,
        company_headers,
        market_ref["palm"],
        quantity_kg=4000,
        disposal_method="burned",
    )

    batch = client.post(
        "/api/v1/batches",
        json={
            "process_type": "composting",
            "inputs": [
                {
                    "category_id": market_ref["palm"],
                    "quantity_kg": 4000,
                    "listing_id": deal["listing_id"],
                }
            ],
        },
        headers=company_headers,
    )
    assert batch.status_code == 201, batch.text

    report = client.get(f"/api/v1/impact/offers/{deal['offer_id']}", headers=company_headers)
    assert report.status_code == 200, report.text
    body = report.json()

    assert body["offer_id"] == deal["offer_id"]
    assert body["batch_code"] == batch.json()["batch_code"]
    assert body["waste_valorised_kg"] == 4000
    assert body["waste_diverted_kg"] == 4000
    assert body["disposal_method_declared"] == "burned"
    assert body["transport"]["distance_km"] > 0
    assert body["transport"]["co2e_kg"] > 0
    # No verified composition yet: no substitution claim (SRS 14).
    assert body["fertilizer_substitution"] is None

    lines = (body.get("assumptions") or []) + (body.get("notes") or [])
    assert any("déclaré" in line for line in lines)
    assert any("Estimations indicatives" in line for line in lines)


def test_impact_report_is_served_to_its_actors(
    client: TestClient,
    db_session: Session,
    auth_headers,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
) -> None:
    """A stored record is readable by its company, not by a stranger."""
    company = db_session.execute(select(User).where(User.email == COMPANY["email"])).scalar_one()
    _store_impact(db_session, 31, company_user_id=company.id)

    report = client.get("/api/v1/impact/offers/31", headers=company_headers)
    assert report.status_code == 200, report.text
    body = report.json()
    assert body["offer_id"] == 31
    assert body["waste_valorised_kg"] == 4000.0
    assert body["waste_diverted_kg"] == 4000.0
    assert body["disposal_method_declared"] == "burned"
    assert body["transport"] == {
        "distance_km": 38.2,
        "co2e_kg": 61.12,
        # Echoed from the seeded factor row, not the NO_SOURCE placeholder.
        "factor_source": "to be provided",
    }
    assert body["fertilizer_substitution"] is None
    assert any("composition non vérifiée" in note for note in body["notes"])
    assert any("non vérifié" in note for note in body["notes"])

    stranger = client.get("/api/v1/impact/offers/31", headers=auth_headers(COMPANY_B))
    assert stranger.status_code == 403
    assert client.get("/api/v1/impact/offers/31").status_code == 401


def test_impact_me_sums_the_actor_own_records(
    client: TestClient,
    db_session: Session,
    auth_headers,
    company_headers: dict[str, str],
    market_ref: dict[str, int],
) -> None:
    company = db_session.execute(select(User).where(User.email == COMPANY["email"])).scalar_one()
    empty = client.get("/api/v1/impact/me", headers=company_headers).json()
    assert empty["transactions"] == 0
    assert empty["waste_valorised_kg"] == 0.0
    assert any("Aucune transaction terminée" in note for note in empty["notes"])

    _store_impact(db_session, 41, company_user_id=company.id, quantity_kg=1000)
    _store_impact(
        db_session, 42, company_user_id=company.id, quantity_kg=500, disposal_method="spread"
    )
    _store_impact(db_session, 43, company_user_id=None, quantity_kg=9999)

    summary = client.get("/api/v1/impact/me", headers=company_headers).json()
    assert summary["transactions"] == 2
    assert summary["waste_valorised_kg"] == 1500.0
    # Only the burned lot counts as diverted (SRS 14).
    assert summary["waste_diverted_kg"] == 1000.0
    assert summary["transport_co2e_kg"] > 0

    # A farmer sees its own impact as a supplier of waste: with no record of
    # its own, the page answers with zeros and says why, not with a 403.
    farmer = client.get("/api/v1/impact/me", headers=auth_headers(BUYER)).json()
    assert farmer["transactions"] == 0
    assert any("Aucune transaction terminée" in note for note in farmer["notes"])


def test_national_dashboard_hides_wilayas_under_three_contributors(
    client: TestClient, db_session: Session, market_ref: dict[str, int]
) -> None:
    """Business rule 12, on a public endpoint."""
    suppliers = [uuid.uuid4() for _ in range(3)]
    for index, supplier in enumerate(suppliers):
        _store_impact(
            db_session, 50 + index, supplier_user_id=supplier, wilaya_id=7, quantity_kg=1000
        )
    # Tizi Ouzou has a single contributor: it must not appear.
    _store_impact(
        db_session,
        60,
        supplier_user_id=uuid.uuid4(),
        wilaya_id=15,
        category_code="olive_pomace",
        quantity_kg=5000,
    )

    response = client.get("/api/v1/impact/national")  # public, no token
    assert response.status_code == 200, response.text
    body = response.json()

    assert [row["wilaya"] for row in body["items"]] == ["Biskra"]
    assert body["items"][0]["contributors"] == 3
    assert body["items"][0]["waste_valorised_kg"] == 3000.0
    assert body["hidden_wilayas"] == 1
    assert any("moins de 3 contributeurs" in note for note in body["notes"])
    assert "Tizi Ouzou" not in response.text


def test_national_dashboard_date_filters(
    client: TestClient, db_session: Session, market_ref: dict[str, int]
) -> None:
    for index in range(3):
        _store_impact(db_session, 70 + index, supplier_user_id=uuid.uuid4(), wilaya_id=7)

    today = dt.date.today()
    inside = client.get(f"/api/v1/impact/national?from={today.isoformat()}").json()
    assert inside["items"] and inside["items"][0]["wilaya"] == "Biskra"

    tomorrow = today + dt.timedelta(days=1)
    outside = client.get(f"/api/v1/impact/national?from={tomorrow.isoformat()}").json()
    assert outside["items"] == []
    assert any("Aucune transaction terminée" in note for note in outside["notes"])


# --------------------------------------------------------------------------- #
# seed/seed_market.py
# --------------------------------------------------------------------------- #
def test_market_seed_rows_are_unverified_and_sourced_as_pending() -> None:
    """SRS 7: a value without a precise citation is never marked verified."""
    from seed import seed_market

    for _code, _value, _unit, source, verified in seed_market.EMISSION_FACTORS:
        assert verified is False
        assert seed_market._TO_SOURCE in source
    for row in seed_market.PROCESS_TARGETS:
        assert row[-1] is False
        assert seed_market._TO_SOURCE in row[-2]

    # The seeded factor is the one the impact engine looks up.
    codes = {code for code, *_ in seed_market.EMISSION_FACTORS}
    assert impact_engine.TRANSPORT_FACTOR_CODE in codes

    # The pasteable section mentions every seeded table and the version stamp.
    section = seed_market.DATA_SOURCES_SECTION
    for expected in ("emission_factors", "process_targets", "CROP_RULES", "{factors_version}"):
        assert expected in section


def test_market_seed_is_idempotent(db_session: Session, monkeypatch) -> None:
    from seed import seed_market

    monkeypatch.setattr(seed_market, "init_db", lambda: None)
    monkeypatch.setattr(seed_market, "SessionLocal", lambda: _NonClosingSession(db_session))

    seed_market.main()
    seed_market.main()

    factors = list(db_session.execute(select(EmissionFactor)).scalars())
    targets = list(db_session.execute(select(ProcessTarget)).scalars())
    assert len(factors) == len(seed_market.EMISSION_FACTORS)
    assert len(targets) == len(seed_market.PROCESS_TARGETS)
    assert factors[0].verified is False
    assert targets[0].cn_min == 25.0 and targets[0].moisture_max_pct == 60.0

    # The assistant's recipes: seeded unverified, and only for the categories
    # this fixture holds, so re-running cannot duplicate a row.
    recipes = list(db_session.execute(select(ProductRecipe)).scalars())
    assert {r.product_type for r in recipes} == {"palm_manure_compost"}
    assert sum(r.share_pct for r in recipes) == 100.0
    assert all(r.verified is False and r.source for r in recipes)


class _NonClosingSession:
    """Lends the test session to a seed script without letting it close it."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def __enter__(self) -> Session:
        return self._session

    def __exit__(self, *_exc) -> None:
        return None
