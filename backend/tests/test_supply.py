"""Supply side: listings, photo pre-classification, matching, offers, admin.

Acceptance criteria of SRS v2.0 section 17 covered here:
    CA-2  publish a listing      -> it appears in the company search with the
                                    right category and quantity
    CA-3  AI unavailable         -> 200 with a to-verify flag, and the listing
                                    can still be published by hand
    CA-4  consult my matches     -> sorted by score, with distance and an
                                    explanation, nothing outside the criteria
    CA-5  accept an offer        -> listing reserved, the other offers
                                    rejected, collection pending

Plus the full chain that business rule 13.11 depends on: listing, offer,
acceptance, collection, batch, product, impact report.
"""

from __future__ import annotations

import datetime as dt

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai import matcher, vision
from app.core.enums import ListingStatus, UserRole
from app.models.core import User, WasteCategory
from app.models.market import EmissionFactor, ProcessTarget
from app.models.supply import PurchaseOffer, WasteListing
from app.services import storage
from tests.conftest import COMPANY, SUPPLIER

#: A second farmer, to prove a listing is never editable by another one.
SUPPLIER_B = {
    "email": "deuxieme@example.dz",
    "password": "motdepasse123",
    "role": "supplier",
    "full_name": "Hocine Ait",
    "wilaya": "Tizi Ouzou",
    "lat": 36.71,
    "lng": 4.04,
}

#: A company whose criteria exclude everything the fixtures publish.
COMPANY_NARROW = {
    "email": "etroite@exemple-compost.dz",
    "password": "motdepasse123",
    "role": "company",
    "full_name": "Narrow Manager",
    "wilaya": "Biskra",
    "lat": 34.85,
    "lng": 5.73,
    "company": {
        "name": "Narrow Compost",
        "accepted_categories": ["manure"],
        "min_qty_kg": 10000,
        "max_distance_km": 10,
        "capacity_kg_month": 50000,
    },
}

PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"0" * 64


# --------------------------------------------------------------------------- #
# Fixtures
# --------------------------------------------------------------------------- #
@pytest.fixture()
def supply_ref(db_session: Session) -> dict[str, int]:
    """Category ids, composting targets and the transport emission factor.

    The two categories come from the shared fixture; the batch planner needs a
    moisture, and the impact report needs the factor.
    """
    palm = db_session.execute(
        select(WasteCategory).where(WasteCategory.code == "date_palm_residue")
    ).scalar_one()
    palm.typical_moisture_pct = 15.0
    manure = db_session.execute(
        select(WasteCategory).where(WasteCategory.code == "manure")
    ).scalar_one()
    manure.typical_moisture_pct = 65.0
    db_session.add_all(
        [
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
    return {"palm": palm.id, "manure": manure.id}


@pytest.fixture()
def supplier_headers(auth_headers) -> dict[str, str]:
    return auth_headers(SUPPLIER)


@pytest.fixture()
def company_headers(auth_headers) -> dict[str, str]:
    return auth_headers(COMPANY)


@pytest.fixture()
def local_storage(tmp_path, monkeypatch) -> None:
    """Keep uploaded photos inside the test's own directory."""
    monkeypatch.setattr(storage, "LOCAL_ROOT", tmp_path / "uploads")


def _make_admin(client: TestClient, db_session: Session, auth_headers) -> dict[str, str]:
    """Register a buyer, then promote it in the database.

    An admin cannot self-register (SRS 10.2), so this is the only way to get
    one in a test.
    """
    body = {
        "email": "admin@ghalla.dz",
        "password": "motdepasse123",
        "role": "buyer",
        "full_name": "Admin GHALLA",
        "wilaya": "Biskra",
    }
    headers = auth_headers(body)
    user = db_session.execute(select(User).where(User.email == body["email"])).scalar_one()
    user.role = UserRole.admin
    db_session.commit()
    return headers


# --------------------------------------------------------------------------- #
# Helpers reused by tests/test_market.py (CA-12)
# --------------------------------------------------------------------------- #
def publish_listing(
    client: TestClient,
    headers: dict[str, str],
    category_id: int,
    *,
    quantity_kg: float = 4000.0,
    price_per_kg_dzd: float = 6.0,
    disposal_method: str = "burned",
    wilaya: str | None = "Biskra",
    lat: float | None = 35.0,
    lng: float | None = 6.0,
    available_from: str | None = None,
    description: str | None = None,
    ai_result: str | None = None,
) -> dict:
    """POST /waste with the usual defaults. Returns the created listing."""
    data: dict[str, object] = {
        "category_id": category_id,
        "quantity_kg": quantity_kg,
        "price_per_kg_dzd": price_per_kg_dzd,
        "disposal_method": disposal_method,
    }
    for key, value in (
        ("wilaya", wilaya),
        ("lat", lat),
        ("lng", lng),
        ("available_from", available_from),
        ("description", description),
        ("ai_result", ai_result),
    ):
        if value is not None:
            data[key] = value

    response = client.post("/api/v1/waste", data=data, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def sell_waste_to_company(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    category_id: int,
    *,
    quantity_kg: float = 4000.0,
    disposal_method: str = "burned",
    collect: bool = True,
) -> dict:
    """The supply chain up to the collection: listing, offer, accept, collected.

    Returns `{"listing_id", "offer_id", "quantity_kg"}`, which is what the
    market side needs to build a batch from bought material.
    """
    listing = publish_listing(
        client,
        supplier_headers,
        category_id,
        quantity_kg=quantity_kg,
        disposal_method=disposal_method,
    )
    offer = client.post(
        "/api/v1/offers",
        json={"listing_id": listing["id"], "price_per_kg_dzd": 7.5, "message": "Collecte lundi"},
        headers=company_headers,
    )
    assert offer.status_code == 201, offer.text
    offer_id = offer.json()["id"]

    accepted = client.patch(f"/api/v1/offers/{offer_id}/accept", headers=supplier_headers)
    assert accepted.status_code == 200, accepted.text

    if collect:
        for step in ("scheduled", "collected"):
            moved = client.patch(
                f"/api/v1/offers/{offer_id}/collection",
                json={"collection_status": step},
                headers=company_headers,
            )
            assert moved.status_code == 200, moved.text

    return {"listing_id": listing["id"], "offer_id": offer_id, "quantity_kg": quantity_kg}


# --------------------------------------------------------------------------- #
# IA-1 photo pre-classification, as pure functions
# --------------------------------------------------------------------------- #
def test_normalise_result_keeps_a_confident_known_category() -> None:
    result = vision.normalise_result(
        {
            "category_code": "date_palm_residue",
            "confidence": 0.91,
            "visible_condition": "Palmes sèches",
            "contamination_visible": False,
            "suggested_pathways": ["Compostage (process to be validated)"],
        },
        ["date_palm_residue", "manure"],
    )
    assert result["category_code"] == "date_palm_residue"
    assert result["confidence"] == 0.91
    assert result["needs_verification"] is False
    assert result["disclaimer"] == vision.DISCLAIMER


def test_low_confidence_requires_verification() -> None:
    """IA-1: below 0.6 the result must be checked by a human."""
    result = vision.normalise_result(
        {"category_code": "manure", "confidence": 0.42}, ["manure"]
    )
    assert result["confidence"] == 0.42
    assert result["needs_verification"] is True


def test_a_category_the_platform_does_not_know_is_dropped() -> None:
    """The model may not invent a category outside `waste_categories`."""
    result = vision.normalise_result(
        {"category_code": "banana_peels", "confidence": 0.95}, ["manure"]
    )
    assert result["category_code"] is None
    assert result["confidence"] == 0.0
    assert result["needs_verification"] is True
    assert result["unavailable_reason"] == "unknown_category_suggested"


def test_visible_contamination_requires_verification() -> None:
    """Rule 13.6 starts here: contamination must never pass unnoticed."""
    result = vision.normalise_result(
        {"category_code": "manure", "confidence": 0.99, "contamination_visible": True},
        ["manure"],
    )
    assert result["contamination_visible"] is True
    assert result["needs_verification"] is True


def test_malformed_model_answers_never_raise() -> None:
    assert vision.normalise_result({}, ["manure"])["needs_verification"] is True
    noisy = vision.normalise_result(
        {"category_code": "manure", "confidence": "beaucoup", "suggested_pathways": "non"},
        ["manure"],
    )
    assert noisy["confidence"] == 0.0
    assert noisy["suggested_pathways"] == []


def test_json_fence_around_the_answer_is_tolerated() -> None:
    payload = vision._parse_json('```json\n{"category_code": "manure"}\n```')
    assert payload == {"category_code": "manure"}
    with pytest.raises(ValueError):
        vision._parse_json("I cannot help with that")


def test_classify_waste_falls_back_when_the_model_fails(monkeypatch) -> None:
    """CA-3 at engine level: any AI failure becomes a to-verify result."""
    monkeypatch.setattr(vision.settings, "GEMINI_API_KEY", "test-key")

    def boom(*args, **kwargs):
        raise TimeoutError("Gemini unreachable")

    monkeypatch.setattr(vision, "_call_llm", boom)
    result = vision.classify_waste(PNG_BYTES, "image/png", ["manure"])
    assert result["needs_verification"] is True
    assert result["category_code"] is None
    assert result["unavailable_reason"] == vision.FALLBACK_REASON_ERROR
    assert result["disclaimer"] == vision.DISCLAIMER


def test_classify_waste_without_a_key_says_so(monkeypatch) -> None:
    monkeypatch.setattr(vision.settings, "GEMINI_API_KEY", "")
    result = vision.classify_waste(PNG_BYTES, "image/png", ["manure"])
    assert result["unavailable_reason"] == vision.FALLBACK_REASON_NO_KEY
    assert result["needs_verification"] is True


def test_classify_waste_uses_a_faithful_model_answer(monkeypatch) -> None:
    monkeypatch.setattr(vision.settings, "GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(
        vision,
        "_call_llm",
        lambda *args, **kwargs: '{"category_code": "manure", "confidence": 0.8, '
        '"visible_condition": "Fumier frais", "contamination_visible": false}',
    )
    result = vision.classify_waste(PNG_BYTES, "image/png", ["manure", "date_palm_residue"])
    assert result["category_code"] == "manure"
    assert result["needs_verification"] is False


# --------------------------------------------------------------------------- #
# POST /ai/classify-waste (CA-3 over HTTP)
# --------------------------------------------------------------------------- #
def test_ca3_classify_answers_200_when_the_ai_is_unavailable(
    client: TestClient, supplier_headers: dict[str, str], monkeypatch
) -> None:
    """CA-3: the farmer is never blocked by an unavailable model."""
    monkeypatch.setattr(vision.settings, "GEMINI_API_KEY", "")
    response = client.post(
        "/api/v1/ai/classify-waste",
        files={"image": ("palmes.png", PNG_BYTES, "image/png")},
        headers=supplier_headers,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["needs_verification"] is True
    assert body["category_code"] is None
    assert body["disclaimer"]


def test_ca3_listing_is_published_by_hand_with_the_to_verify_flag(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
    monkeypatch,
) -> None:
    """CA-3, second half: manual entry works and the listing says 'to verify'."""
    monkeypatch.setattr(vision.settings, "GEMINI_API_KEY", "")
    failed = client.post(
        "/api/v1/ai/classify-waste",
        files={"image": ("palmes.png", PNG_BYTES, "image/png")},
        headers=supplier_headers,
    ).json()

    import json

    listing = publish_listing(
        client,
        supplier_headers,
        supply_ref["manure"],
        quantity_kg=1500,
        ai_result=json.dumps(failed),
    )
    assert listing["needs_verification"] is True
    assert listing["category_id"] == supply_ref["manure"]
    assert listing["status"] == "open"

    found = client.get("/api/v1/waste", headers=company_headers).json()
    assert [item["id"] for item in found["items"]] == [listing["id"]]


def test_a_client_cannot_clear_the_verification_flag(
    client: TestClient, supplier_headers: dict[str, str], supply_ref: dict[str, int]
) -> None:
    """The flag is recomputed server-side from the confidence and the category."""
    listing = publish_listing(
        client,
        supplier_headers,
        supply_ref["manure"],
        ai_result='{"category_code": "manure", "confidence": 0.2, "needs_verification": false}',
    )
    assert listing["needs_verification"] is True


def test_correcting_the_ai_category_keeps_the_listing_to_verify(
    client: TestClient, supplier_headers: dict[str, str], supply_ref: dict[str, int]
) -> None:
    """RF-F2: the farmer corrects the suggestion, and that is recorded."""
    listing = publish_listing(
        client,
        supplier_headers,
        supply_ref["manure"],
        ai_result='{"category_code": "date_palm_residue", "confidence": 0.95}',
    )
    assert listing["needs_verification"] is True
    assert listing["ai"]["category_code"] == "date_palm_residue"
    assert listing["category_id"] == supply_ref["manure"]


def test_classify_refuses_an_oversized_or_wrong_file(
    client: TestClient, supplier_headers: dict[str, str]
) -> None:
    too_big = client.post(
        "/api/v1/ai/classify-waste",
        files={"image": ("grande.png", b"0" * (storage.MAX_IMAGE_BYTES + 10), "image/png")},
        headers=supplier_headers,
    )
    assert too_big.status_code == 413
    assert too_big.json()["code"] == "FILE_TOO_LARGE"

    wrong_type = client.post(
        "/api/v1/ai/classify-waste",
        files={"image": ("notes.pdf", b"%PDF-1.4", "application/pdf")},
        headers=supplier_headers,
    )
    assert wrong_type.status_code == 415
    assert wrong_type.json()["code"] == "UNSUPPORTED_MEDIA_TYPE"


# --------------------------------------------------------------------------- #
# CA-2: publish a listing, find it in the company search
# --------------------------------------------------------------------------- #
def test_ca2_published_listing_appears_in_the_company_search(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
) -> None:
    """CA-2: right category, right quantity, visible to a company."""
    created = publish_listing(
        client,
        supplier_headers,
        supply_ref["palm"],
        quantity_kg=4000,
        price_per_kg_dzd=6.0,
        description="Palmes sèches après taille",
    )
    assert created["category"] == "date_palm_residue"
    assert created["quantity_kg"] == 4000
    assert created["total_dzd"] == 24000
    assert created["status"] == "open"
    assert created["disposal_method"] == "burned"

    search = client.get("/api/v1/waste", headers=company_headers)
    assert search.status_code == 200
    body = search.json()
    assert body["total"] == 1
    assert set(body) == {"items", "total", "page", "page_size"}
    item = body["items"][0]
    assert item["id"] == created["id"]
    assert item["category"] == "date_palm_residue"
    assert item["quantity_kg"] == 4000


def test_a_photo_is_stored_and_served_through_a_url(
    client: TestClient,
    supplier_headers: dict[str, str],
    supply_ref: dict[str, int],
    local_storage: None,
) -> None:
    response = client.post(
        "/api/v1/waste",
        data={
            "category_id": supply_ref["palm"],
            "quantity_kg": 2000,
            "price_per_kg_dzd": 5,
            "disposal_method": "dumped",
        },
        files={"image": ("palmes photo.png", PNG_BYTES, "image/png")},
        headers=supplier_headers,
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["has_image"] is True
    assert body["image_path"].startswith("listings/")
    assert body["image_url"]
    # A photo that was never classified still has to be looked at.
    assert body["needs_verification"] is True
    assert "photo.png" in body["image_path"].replace("%20", "")


def test_publishing_refuses_a_bad_photo_or_an_unknown_category(
    client: TestClient, supplier_headers: dict[str, str], supply_ref: dict[str, int]
) -> None:
    wrong_type = client.post(
        "/api/v1/waste",
        data={
            "category_id": supply_ref["palm"],
            "quantity_kg": 100,
            "price_per_kg_dzd": 5,
            "disposal_method": "burned",
        },
        files={"image": ("notes.pdf", b"%PDF-1.4", "application/pdf")},
        headers=supplier_headers,
    )
    assert wrong_type.status_code == 415

    unknown = client.post(
        "/api/v1/waste",
        data={
            "category_id": 9999,
            "quantity_kg": 100,
            "price_per_kg_dzd": 5,
            "disposal_method": "burned",
        },
        headers=supplier_headers,
    )
    assert unknown.status_code == 422
    assert unknown.json()["code"] == "UNKNOWN_CATEGORY"

    negative = client.post(
        "/api/v1/waste",
        data={
            "category_id": supply_ref["palm"],
            "quantity_kg": 0,
            "price_per_kg_dzd": 5,
            "disposal_method": "burned",
        },
        headers=supplier_headers,
    )
    assert negative.status_code == 422


def test_only_a_supplier_publishes_and_only_a_company_searches(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
) -> None:
    refused = client.post(
        "/api/v1/waste",
        data={
            "category_id": supply_ref["palm"],
            "quantity_kg": 100,
            "price_per_kg_dzd": 5,
            "disposal_method": "burned",
        },
        headers=company_headers,
    )
    assert refused.status_code == 403
    assert refused.json()["code"] == "ROLE_NOT_ALLOWED"

    assert client.get("/api/v1/waste", headers=supplier_headers).status_code == 403
    assert client.get("/api/v1/waste").status_code == 401


def test_search_filters_on_category_wilaya_quantity_and_distance(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
    auth_headers,
) -> None:
    """RF-E2: the filters of SRS 10.3, including `near` + `radius_km`."""
    near = publish_listing(
        client, supplier_headers, supply_ref["palm"], quantity_kg=4000, lat=34.9, lng=5.8
    )
    far = publish_listing(
        client,
        supplier_headers,
        supply_ref["manure"],
        quantity_kg=800,
        wilaya="Tizi Ouzou",
        lat=36.71,
        lng=4.04,
    )

    def ids(query: str) -> list[int]:
        response = client.get(f"/api/v1/waste{query}", headers=company_headers)
        assert response.status_code == 200, response.text
        return [item["id"] for item in response.json()["items"]]

    assert ids("") == [far["id"], near["id"]]
    assert ids("?category=date_palm_residue") == [near["id"]]
    assert ids("?wilaya=Tizi Ouzou") == [far["id"]]
    assert ids("?min_qty=1000") == [near["id"]]
    assert ids("?near=34.85,5.73&radius_km=50") == [near["id"]]
    assert ids("?near=34.85,5.73&radius_km=1") == []

    bad = client.get("/api/v1/waste?near=ici", headers=company_headers)
    assert bad.status_code == 422
    assert bad.json()["code"] == "VALIDATION_ERROR"

    unknown_wilaya = client.get("/api/v1/waste?wilaya=Atlantide", headers=company_headers)
    assert unknown_wilaya.status_code == 422
    assert unknown_wilaya.json()["code"] == "UNKNOWN_WILAYA"


def test_my_listings_show_their_offer_count(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
) -> None:
    """RF-F3: the farmer sees how many offers each listing received."""
    listing = publish_listing(client, supplier_headers, supply_ref["palm"])
    assert client.post(
        "/api/v1/offers",
        json={"listing_id": listing["id"], "price_per_kg_dzd": 7},
        headers=company_headers,
    ).status_code == 201

    mine = client.get("/api/v1/waste/mine", headers=supplier_headers)
    assert mine.status_code == 200
    body = mine.json()
    assert body["total"] == 1
    assert body["items"][0]["offers_count"] == 1


def test_a_listing_is_edited_by_its_owner_and_frozen_once_reserved(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
    auth_headers,
) -> None:
    listing = publish_listing(client, supplier_headers, supply_ref["palm"])
    url = f"/api/v1/waste/{listing['id']}"

    edited = client.patch(url, json={"price_per_kg_dzd": 8.5}, headers=supplier_headers)
    assert edited.status_code == 200
    assert edited.json()["price_per_kg_dzd"] == 8.5

    other_farmer = auth_headers(SUPPLIER_B)
    assert client.patch(url, json={"description": "a moi"}, headers=other_farmer).status_code == 403

    offer = client.post(
        "/api/v1/offers",
        json={"listing_id": listing["id"], "price_per_kg_dzd": 7},
        headers=company_headers,
    ).json()
    assert client.patch(
        f"/api/v1/offers/{offer['id']}/accept", headers=supplier_headers
    ).status_code == 200

    frozen = client.patch(url, json={"quantity_kg": 10}, headers=supplier_headers)
    assert frozen.status_code == 409
    assert frozen.json()["code"] == "LISTING_ALREADY_RESERVED"


def test_a_listing_can_only_be_closed_by_hand(
    client: TestClient, supplier_headers: dict[str, str], supply_ref: dict[str, int]
) -> None:
    """The other statuses follow the offers, never a PATCH."""
    listing = publish_listing(client, supplier_headers, supply_ref["palm"])
    url = f"/api/v1/waste/{listing['id']}"

    refused = client.patch(url, json={"status": "collected"}, headers=supplier_headers)
    assert refused.status_code == 422

    closed = client.patch(url, json={"status": "closed"}, headers=supplier_headers)
    assert closed.status_code == 200
    assert closed.json()["status"] == "closed"


def test_a_missing_listing_is_404_and_another_farmers_listing_is_403(
    client: TestClient,
    supplier_headers: dict[str, str],
    supply_ref: dict[str, int],
    auth_headers,
) -> None:
    listing = publish_listing(client, supplier_headers, supply_ref["palm"])
    assert client.get("/api/v1/waste/9999", headers=supplier_headers).status_code == 404
    other = auth_headers(SUPPLIER_B)
    assert client.get(f"/api/v1/waste/{listing['id']}", headers=other).status_code == 403
