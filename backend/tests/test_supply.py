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
    "role": "farmer",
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
        "role": "farmer",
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


# --------------------------------------------------------------------------- #
# IA-2 matcher, as pure functions
# --------------------------------------------------------------------------- #
def test_haversine_matches_a_known_distance() -> None:
    """Biskra to Tizi Ouzou is about 260 km as the crow flies."""
    distance = matcher.haversine_km(34.8504, 5.7280, 36.7118, 4.0458)
    assert 240 <= distance <= 280
    assert matcher.haversine_km(34.85, 5.73, 34.85, 5.73) == 0.0
    assert matcher.haversine_km(34.85, 5.73, None, None) == float("inf")


def test_weights_sum_to_one_and_are_visible() -> None:
    """IA-2: the weights are a shown, editable parameter."""
    assert round(sum(matcher.WEIGHTS.values()), 6) == 1.0
    shown = matcher.parameters()
    assert shown["weights"] == matcher.WEIGHTS
    assert shown["transport_cost_dzd_per_t_km"] == matcher.TRANSPORT_COST_DZD_PER_T_KM
    assert "none" in shown["learning"]


def test_hard_rules_exclude_before_any_score() -> None:
    """CA-4 at engine level: out of criteria means absent, not low-scored."""
    criteria = matcher.CompanyCriteria(
        accepted_categories=("manure",),
        min_qty_kg=1000,
        max_distance_km=150,
        capacity_kg_month=20000,
        lat=34.85,
        lng=5.73,
    )
    wrong_category = matcher.ListingFacts(1, "date_palm_residue", 5000, lat=34.9, lng=5.8)
    too_small = matcher.ListingFacts(2, "manure", 300, lat=34.9, lng=5.8)
    too_far = matcher.ListingFacts(3, "manure", 5000, lat=36.71, lng=4.04)
    good = matcher.ListingFacts(4, "manure", 5000, lat=34.9, lng=5.8)

    assert matcher.score_listing(wrong_category, criteria) is None
    assert matcher.score_listing(too_small, criteria) is None
    assert matcher.score_listing(too_far, criteria) is None

    match = matcher.score_listing(good, criteria)
    assert match is not None
    assert 0 < match.score <= 1
    assert set(match.breakdown) == {"type", "quantity", "distance", "timing"}
    assert match.est_transport_dzd > 0
    assert match.explanation.endswith(".")


def test_a_listing_without_a_position_is_kept_but_flagged() -> None:
    """A missing position is not the same as being outside the radius."""
    criteria = matcher.CompanyCriteria(
        accepted_categories=("manure",), max_distance_km=100, lat=34.85, lng=5.73
    )
    match = matcher.score_listing(matcher.ListingFacts(1, "manure", 2000), criteria)
    assert match is not None
    assert match.distance_km is None
    assert match.est_transport_dzd is None
    assert matcher.FLAG_POSITION_UNKNOWN in match.flags


def test_timing_score_decays_with_availability() -> None:
    today = dt.date(2026, 12, 11)
    assert matcher.timing_score(None, today) == 1.0
    assert matcher.timing_score(dt.date(2026, 12, 1), today) == 1.0
    assert matcher.timing_score(dt.date(2026, 12, 26), today) == 0.5
    assert matcher.timing_score(dt.date(2027, 6, 1), today) == 0.0


def test_transport_cost_uses_tonnes_and_km() -> None:
    assert matcher.transport_cost_dzd(100, 2000, rate_dzd_per_t_km=25) == 5000
    assert matcher.transport_cost_dzd(None, 2000) is None


def test_clustering_groups_nearby_lots_of_the_same_category() -> None:
    """IA-5: one cluster per group of nearby lots, alerts above the threshold."""
    listings = [
        matcher.ListingFacts(1, "manure", 6000, lat=34.85, lng=5.73),
        matcher.ListingFacts(2, "manure", 4000, lat=34.90, lng=5.78),
        matcher.ListingFacts(3, "manure", 2000, lat=36.71, lng=4.04),
        matcher.ListingFacts(4, "date_palm_residue", 1000, lat=34.86, lng=5.74),
        matcher.ListingFacts(5, "manure", 500),  # no position: not a place
    ]
    clusters = matcher.cluster_listings(listings, radius_km=25)
    biggest = clusters[0]
    assert biggest.category == "manure"
    assert sorted(biggest.listing_ids) == [1, 2]
    assert biggest.total_kg == 10000
    assert 34.85 <= biggest.center["lat"] <= 34.90
    assert all(5 not in cluster.listing_ids for cluster in clusters)

    alerts = matcher.cluster_alerts(clusters, radius_km=25)
    assert len(alerts) == 1
    assert "10000 kg" in alerts[0] and "25 km" in alerts[0]


# --------------------------------------------------------------------------- #
# CA-4: my matches
# --------------------------------------------------------------------------- #
def test_ca4_matches_are_sorted_and_never_leave_the_criteria(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
) -> None:
    """CA-4: sorted by score, with distance and an explanation, nothing outside.

    The company accepts date_palm_residue and manure, from 1000 kg, within
    150 km of Biskra.
    """
    close_big = publish_listing(
        client, supplier_headers, supply_ref["manure"], quantity_kg=12000, lat=34.86, lng=5.74
    )
    further_small = publish_listing(
        client, supplier_headers, supply_ref["palm"], quantity_kg=4000, lat=35.0, lng=6.0
    )
    below_minimum = publish_listing(
        client, supplier_headers, supply_ref["palm"], quantity_kg=500, lat=34.86, lng=5.74
    )
    too_far = publish_listing(
        client,
        supplier_headers,
        supply_ref["manure"],
        quantity_kg=9000,
        wilaya="Tizi Ouzou",
        lat=36.71,
        lng=4.04,
    )

    response = client.get("/api/v1/matches", headers=company_headers)
    assert response.status_code == 200, response.text
    body = response.json()

    assert [item["listing_id"] for item in body["items"]] == [
        close_big["id"],
        further_small["id"],
    ]
    assert below_minimum["id"] not in [item["listing_id"] for item in body["items"]]
    assert too_far["id"] not in [item["listing_id"] for item in body["items"]]

    scores = [item["score"] for item in body["items"]]
    assert scores == sorted(scores, reverse=True)

    best = body["items"][0]
    assert best["distance_km"] is not None and best["distance_km"] < 5
    assert best["est_transport_dzd"] > 0
    assert set(best["breakdown"]) == {"type", "quantity", "distance", "timing"}
    assert "Catégorie acceptée" in best["explanation"]
    assert best["category"] == "manure"

    assert body["criteria"]["min_qty_kg"] == 1000
    assert body["criteria"]["max_distance_km"] == 150
    assert sorted(body["criteria"]["accepted_categories"]) == ["date_palm_residue", "manure"]
    assert body["parameters"]["weights"]
    assert body["disclaimer"]


def test_matches_are_empty_for_a_company_whose_criteria_match_nothing(
    client: TestClient,
    supplier_headers: dict[str, str],
    supply_ref: dict[str, int],
    auth_headers,
) -> None:
    """CA-4, the other way round: a category never accepted never appears."""
    publish_listing(client, supplier_headers, supply_ref["palm"], quantity_kg=4000)
    narrow = auth_headers(COMPANY_NARROW)
    body = client.get("/api/v1/matches", headers=narrow).json()
    assert body["items"] == []
    assert body["total"] == 0
    assert body["criteria"]["accepted_categories"] == ["manure"]


def test_only_a_company_sees_its_matches(
    client: TestClient, supplier_headers: dict[str, str]
) -> None:
    assert client.get("/api/v1/matches", headers=supplier_headers).status_code == 403
    assert client.get("/api/v1/matches").status_code == 401


def test_radar_clusters_open_listings(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
) -> None:
    """RF-E7: nearby lots grouped, with the parameters that produced them."""
    publish_listing(
        client, supplier_headers, supply_ref["manure"], quantity_kg=6000, lat=34.85, lng=5.73
    )
    publish_listing(
        client, supplier_headers, supply_ref["manure"], quantity_kg=4000, lat=34.90, lng=5.78
    )
    response = client.get("/api/v1/radar?radius_km=25", headers=company_headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert len(body["clusters"]) == 1
    cluster = body["clusters"][0]
    assert cluster["listings_count"] == 2
    assert cluster["total_kg"] == 10000
    assert cluster["category"] == "manure"
    assert body["alerts"] and "Shared collection" in body["alerts"][0]
    assert body["parameters"]["radius_km"] == 25


def test_regional_resources_aggregate_by_wilaya_and_category(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
) -> None:
    """RF-E8: SQL aggregation, with the note that it is not an estimate."""
    publish_listing(client, supplier_headers, supply_ref["manure"], quantity_kg=6000)
    publish_listing(client, supplier_headers, supply_ref["manure"], quantity_kg=4000)
    publish_listing(
        client,
        supplier_headers,
        supply_ref["palm"],
        quantity_kg=1000,
        wilaya="Tizi Ouzou",
        lat=36.71,
        lng=4.04,
    )

    body = client.get("/api/v1/resources/regional", headers=company_headers).json()
    assert body["total_kg"] == 11000
    rows = {(row["wilaya"], row["category"]): row for row in body["items"]}
    assert rows[("Biskra", "manure")]["listings"] == 2
    assert rows[("Biskra", "manure")]["total_kg"] == 10000
    assert rows[("Tizi Ouzou", "date_palm_residue")]["total_kg"] == 1000
    assert "not a regional production estimate" in body["note"]

    filtered = client.get(
        "/api/v1/resources/regional?category=manure", headers=company_headers
    ).json()
    assert [row["category"] for row in filtered["items"]] == ["manure"]


# --------------------------------------------------------------------------- #
# CA-5: accept an offer
# --------------------------------------------------------------------------- #
def test_ca5_accepting_an_offer_reserves_the_listing_and_rejects_the_others(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
    auth_headers,
    db_session: Session,
) -> None:
    """CA-5 and business rule 13.1, in one transaction."""
    listing = publish_listing(client, supplier_headers, supply_ref["palm"], quantity_kg=4000)
    other_company = auth_headers(COMPANY_NARROW)

    first = client.post(
        "/api/v1/offers",
        json={"listing_id": listing["id"], "price_per_kg_dzd": 7.5, "message": "Collecte lundi"},
        headers=company_headers,
    )
    assert first.status_code == 201, first.text
    assert first.json()["total_dzd"] == 30000  # 4000 kg x 7.5 DZD, server-side
    assert first.json()["status"] == "pending"
    assert first.json()["collection_status"] == "pending"

    second = client.post(
        "/api/v1/offers",
        json={"listing_id": listing["id"], "price_per_kg_dzd": 6.0},
        headers=other_company,
    )
    assert second.status_code == 201

    accepted = client.patch(
        f"/api/v1/offers/{first.json()['id']}/accept", headers=supplier_headers
    )
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["status"] == "accepted"
    assert accepted.json()["collection_status"] == "pending"

    reserved = client.get(f"/api/v1/waste/{listing['id']}", headers=supplier_headers).json()
    assert reserved["status"] == "reserved"

    loser = db_session.get(PurchaseOffer, second.json()["id"])
    db_session.refresh(loser)
    assert loser.status.value == "rejected"

    # The listing no longer accepts offers, and the losing offer is final.
    late = client.post(
        "/api/v1/offers",
        json={"listing_id": listing["id"], "price_per_kg_dzd": 9.0},
        headers=other_company,
    )
    assert late.status_code == 409
    assert late.json()["code"] == "LISTING_NOT_OPEN"

    second_accept = client.patch(
        f"/api/v1/offers/{second.json()['id']}/accept", headers=supplier_headers
    )
    assert second_accept.status_code == 409
    assert second_accept.json()["code"] == "INVALID_OFFER_TRANSITION"

    withdrawn = client.patch(
        f"/api/v1/offers/{first.json()['id']}/withdraw", headers=company_headers
    )
    assert withdrawn.status_code == 409


def test_one_active_offer_per_company_and_listing(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
) -> None:
    """Business rule 13.2, with withdrawal as the way out."""
    listing = publish_listing(client, supplier_headers, supply_ref["palm"])
    body = {"listing_id": listing["id"], "price_per_kg_dzd": 7.0}

    first = client.post("/api/v1/offers", json=body, headers=company_headers)
    assert first.status_code == 201

    duplicate = client.post("/api/v1/offers", json=body, headers=company_headers)
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "OFFER_ALREADY_SENT"

    assert client.patch(
        f"/api/v1/offers/{first.json()['id']}/withdraw", headers=company_headers
    ).status_code == 200
    assert client.post("/api/v1/offers", json=body, headers=company_headers).status_code == 201


def test_offers_are_answered_only_by_the_two_sides(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
    auth_headers,
) -> None:
    listing = publish_listing(client, supplier_headers, supply_ref["palm"])
    offer = client.post(
        "/api/v1/offers",
        json={"listing_id": listing["id"], "price_per_kg_dzd": 7.0},
        headers=company_headers,
    ).json()

    # The company that sent it cannot accept it on the farmer's behalf.
    assert client.patch(
        f"/api/v1/offers/{offer['id']}/accept", headers=company_headers
    ).status_code == 403
    # Another farmer cannot either.
    assert client.patch(
        f"/api/v1/offers/{offer['id']}/reject", headers=auth_headers(SUPPLIER_B)
    ).status_code == 403
    # And the farmer cannot withdraw the company's offer.
    assert client.patch(
        f"/api/v1/offers/{offer['id']}/withdraw", headers=supplier_headers
    ).status_code == 403
    assert client.patch("/api/v1/offers/9999/accept", headers=supplier_headers).status_code == 404

    refused = client.patch(f"/api/v1/offers/{offer['id']}/reject", headers=supplier_headers)
    assert refused.status_code == 200
    assert refused.json()["status"] == "rejected"


def test_offers_mine_shows_sent_or_received(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
    auth_headers,
) -> None:
    listing = publish_listing(client, supplier_headers, supply_ref["palm"])
    offer = client.post(
        "/api/v1/offers",
        json={"listing_id": listing["id"], "price_per_kg_dzd": 7.0},
        headers=company_headers,
    ).json()

    sent = client.get("/api/v1/offers/mine", headers=company_headers).json()
    assert [item["id"] for item in sent["items"]] == [offer["id"]]
    assert sent["items"][0]["listing"]["category"] == "date_palm_residue"

    received = client.get("/api/v1/offers/mine", headers=supplier_headers).json()
    assert [item["id"] for item in received["items"]] == [offer["id"]]

    # Another company sees none of it.
    assert client.get("/api/v1/offers/mine", headers=auth_headers(COMPANY_NARROW)).json()[
        "total"
    ] == 0


def test_collection_moves_forward_only_and_collects_the_listing(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
    auth_headers,
) -> None:
    """Business rule 13.3, and the listing's own status at the end."""
    listing = publish_listing(client, supplier_headers, supply_ref["palm"])
    offer = client.post(
        "/api/v1/offers",
        json={"listing_id": listing["id"], "price_per_kg_dzd": 7.0},
        headers=company_headers,
    ).json()
    url = f"/api/v1/offers/{offer['id']}/collection"

    too_early = client.patch(url, json={"collection_status": "scheduled"}, headers=company_headers)
    assert too_early.status_code == 409
    assert too_early.json()["code"] == "OFFER_NOT_ACCEPTED"

    client.patch(f"/api/v1/offers/{offer['id']}/accept", headers=supplier_headers)

    scheduled = client.patch(
        url, json={"collection_status": "scheduled"}, headers=company_headers
    )
    assert scheduled.status_code == 200
    assert scheduled.json()["collection_status"] == "scheduled"

    # A third party is not part of this collection.
    assert client.patch(
        url, json={"collection_status": "collected"}, headers=auth_headers(COMPANY_NARROW)
    ).status_code == 403

    collected = client.patch(
        url, json={"collection_status": "collected"}, headers=supplier_headers
    )
    assert collected.status_code == 200
    assert collected.json()["collected_at"] is not None
    assert collected.json()["listing"]["status"] == "collected"

    backwards = client.patch(url, json={"collection_status": "scheduled"}, headers=company_headers)
    assert backwards.status_code == 409
    assert backwards.json()["code"] == "INVALID_COLLECTION_TRANSITION"


def test_a_collected_transaction_without_a_batch_has_no_impact_report(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
) -> None:
    """Business rule 13.11 needs both halves: collected is not enough."""
    deal = sell_waste_to_company(
        client, supplier_headers, company_headers, supply_ref["palm"], quantity_kg=3000
    )
    report = client.get(f"/api/v1/impact/offers/{deal['offer_id']}", headers=company_headers)
    assert report.status_code == 409
    assert report.json()["code"] == "TRANSACTION_NOT_COMPLETED"


# --------------------------------------------------------------------------- #
# Administration (SRS 10.9)
# --------------------------------------------------------------------------- #
def test_admin_lists_and_filters_users(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    db_session: Session,
    auth_headers,
) -> None:
    admin_headers = _make_admin(client, db_session, auth_headers)

    everyone = client.get("/api/v1/admin/users", headers=admin_headers)
    assert everyone.status_code == 200
    assert everyone.json()["total"] == 3
    assert set(everyone.json()) == {"items", "total", "page", "page_size"}

    farmers = client.get("/api/v1/admin/users?role=farmer", headers=admin_headers).json()
    assert [item["role"] for item in farmers["items"]] == ["farmer"]
    assert farmers["items"][0]["wilaya"] == "Biskra"

    searched = client.get("/api/v1/admin/users?q=compost", headers=admin_headers).json()
    assert searched["total"] == 1
    assert searched["items"][0]["role"] == "company"

    assert client.get("/api/v1/admin/users", headers=company_headers).status_code == 403


def test_admin_suspends_an_account_but_not_their_own(
    client: TestClient,
    supplier_headers: dict[str, str],
    db_session: Session,
    auth_headers,
) -> None:
    """RF-A2: a suspended account keeps its data and can no longer act."""
    admin_headers = _make_admin(client, db_session, auth_headers)
    supplier = db_session.execute(
        # By email, not by role: every farm in this suite is a `farmer` now.
        select(User).where(User.email == SUPPLIER["email"].lower())
    ).scalar_one()

    suspended = client.patch(
        f"/api/v1/admin/users/{supplier.id}/active",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert suspended.status_code == 200
    assert suspended.json()["is_active"] is False

    blocked = client.get("/api/v1/waste/mine", headers=supplier_headers)
    assert blocked.status_code == 403
    assert blocked.json()["code"] == "ACCOUNT_SUSPENDED"

    back = client.patch(
        f"/api/v1/admin/users/{supplier.id}/active",
        json={"is_active": True},
        headers=admin_headers,
    )
    assert back.status_code == 200
    assert client.get("/api/v1/waste/mine", headers=supplier_headers).status_code == 200

    admin = db_session.execute(select(User).where(User.role == UserRole.admin)).scalar_one()
    own = client.patch(
        f"/api/v1/admin/users/{admin.id}/active",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert own.status_code == 409

    missing = client.patch(
        "/api/v1/admin/users/00000000-0000-0000-0000-000000000000/active",
        json={"is_active": False},
        headers=admin_headers,
    )
    assert missing.status_code == 404


def test_admin_stats_count_the_platform(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
    db_session: Session,
    auth_headers,
) -> None:
    """RF-A3: every figure aggregated in SQL, with its caveat."""
    admin_headers = _make_admin(client, db_session, auth_headers)
    sell_waste_to_company(
        client, supplier_headers, company_headers, supply_ref["palm"], quantity_kg=4000
    )
    publish_listing(client, supplier_headers, supply_ref["manure"], quantity_kg=1000)

    body = client.get("/api/v1/admin/stats", headers=admin_headers).json()
    assert body["users"]["farmer"] == 1
    assert body["users"]["company"] == 1
    assert body["users"]["total"] == 3
    assert body["users"]["suspended"] == 0
    assert body["listings"]["total"] == 2
    assert body["listings"]["collected"] == 1
    assert body["listings"]["kg_published"] == 5000
    assert body["offers"]["accepted"] == 1
    assert body["offers"]["collected"] == 1
    assert body["products"] == {"total": 0, "lab_verified": 0, "lab_pending": 0}
    assert body["waste_kg"] == {"valorised": 0.0, "diverted": 0.0}
    assert "impact reports" in body["note"]

    assert client.get("/api/v1/admin/stats", headers=company_headers).status_code == 403


def test_the_listing_model_rejects_a_non_positive_quantity(db_session: Session) -> None:
    """The check constraint backs up the API's own validation."""
    from sqlalchemy.exc import IntegrityError

    supplier = User(
        email="direct@example.dz",
        password_hash="x",
        full_name="Direct",
        role=UserRole.farmer,
    )
    db_session.add(supplier)
    db_session.commit()

    db_session.add(
        WasteListing(
            supplier_user_id=supplier.id,
            category_id=db_session.execute(select(WasteCategory.id)).scalars().first(),
            quantity_kg=0,
            price_per_kg_dzd=5,
            status=ListingStatus.open,
        )
    )
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


# --------------------------------------------------------------------------- #
# The origin reaches the public passport (SRS 12, rule 13.11)
# --------------------------------------------------------------------------- #
def test_the_bought_listing_gives_the_passport_its_origin_wilaya(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
    local_storage: None,
) -> None:
    """The listing's wilaya travels with the material, and no farmer is named.

    The passport's origin stage can only show a wilaya because `POST /batches`
    copies it from the purchased listing into `batch_inputs.origin_wilaya_id`.
    """
    deal = sell_waste_to_company(
        client, supplier_headers, company_headers, supply_ref["palm"], quantity_kg=4000
    )
    batch = client.post(
        "/api/v1/batches",
        json={
            "process_type": "composting",
            "inputs": [
                {
                    "category_id": supply_ref["palm"],
                    "quantity_kg": 4000,
                    "listing_id": deal["listing_id"],
                }
            ],
        },
        headers=company_headers,
    )
    assert batch.status_code == 201, batch.text
    batch_id = batch.json()["id"]

    for step in ("in_progress", "completed"):
        moved = client.patch(
            f"/api/v1/batches/{batch_id}/status",
            json={"status": step},
            headers=company_headers,
        )
        assert moved.status_code == 200, moved.text

    product = client.post(
        "/api/v1/products",
        data={
            "batch_id": str(batch_id),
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
        },
        files={"lab_report": ("analyse.pdf", b"%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n",
                             "application/pdf")},
        headers=company_headers,
    )
    assert product.status_code == 201, product.text

    # The passport is public: no token at all.
    passport = client.get(f"/api/v1/passport/{product.json()['passport_slug']}")
    assert passport.status_code == 200, passport.text
    body = passport.json()

    assert [row["wilaya"] for row in body["origin"]] == ["Biskra"]
    assert [row["category"] for row in body["origin"]] == ["date_palm_residue"]
    assert [row["supplier"] for row in body["collection"]] == ["masked"]
    assert body["collection"][0]["quantity_kg"] == 4000

    # No personal data anywhere in the passport (SRS 12).
    text = passport.text.lower()
    assert SUPPLIER["email"].lower() not in text
    assert SUPPLIER["full_name"].lower() not in text


def test_verifying_the_lab_report_fills_the_impact_substitution(
    client: TestClient,
    supplier_headers: dict[str, str],
    company_headers: dict[str, str],
    supply_ref: dict[str, int],
    db_session: Session,
    local_storage: None,
    auth_headers,
) -> None:
    """SRS 14: substitution appears only once the composition is verified.

    The impact report is written when the waste reaches a batch, which is
    before any laboratory verification, so verifying has to come back and fill
    it in - and taking the verification back has to remove it again.
    """
    admin_headers = _make_admin(client, db_session, auth_headers)
    deal = sell_waste_to_company(
        client, supplier_headers, company_headers, supply_ref["palm"], quantity_kg=4000
    )
    batch = client.post(
        "/api/v1/batches",
        json={
            "process_type": "composting",
            "inputs": [
                {
                    "category_id": supply_ref["palm"],
                    "quantity_kg": 4000,
                    "listing_id": deal["listing_id"],
                }
            ],
        },
        headers=company_headers,
    )
    assert batch.status_code == 201, batch.text
    batch_id = batch.json()["id"]
    for step in ("in_progress", "completed"):
        client.patch(
            f"/api/v1/batches/{batch_id}/status", json={"status": step}, headers=company_headers
        )

    product = client.post(
        "/api/v1/products",
        data={
            "batch_id": str(batch_id),
            "name": "Compost lot 1",
            "product_class": "compost",
            "price_per_kg_dzd": "45",
            "stock_kg": "2000",
            "n_pct": "1.5",
            "p_pct": "0.6",
            "k_pct": "1.0",
            "organic_matter_pct": "38",
            "ph": "7.6",
            "ec_ds_m": "3.1",
            "lab_name": "Laboratoire exemple",
        },
        files={"lab_report": ("analyse.pdf", b"%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n",
                             "application/pdf")},
        headers=company_headers,
    )
    assert product.status_code == 201, product.text
    product_id = product.json()["id"]

    url = f"/api/v1/impact/offers/{deal['offer_id']}"
    before = client.get(url, headers=company_headers).json()
    assert before["fertilizer_substitution"] is None
    assert any("composition non vérifiée" in line for line in before["notes"])

    verified = client.patch(
        f"/api/v1/admin/products/{product_id}/verify-lab",
        json={"verified": True},
        headers=admin_headers,
    )
    assert verified.status_code == 200
    assert verified.json()["lab"]["verified"] is True

    after = client.get(url, headers=company_headers).json()
    substitution = after["fertilizer_substitution"]
    assert substitution is not None
    # The whole lot fed the batch, so the whole published stock is attributed.
    assert substitution["n_kg"] == 30.0  # 2000 kg x 1.5 %
    assert substitution["p_kg"] == 12.0  # 2000 kg x 0.6 %
    assert substitution["k_kg"] == 20.0  # 2000 kg x 1.0 %
    assert "pas une dose d'application" in substitution["basis"]
    # The rest of the report is unchanged.
    assert after["waste_valorised_kg"] == before["waste_valorised_kg"]
    assert after["transport"]["co2e_kg"] == before["transport"]["co2e_kg"]

    taken_back = client.patch(
        f"/api/v1/admin/products/{product_id}/verify-lab",
        json={"verified": False},
        headers=admin_headers,
    )
    assert taken_back.status_code == 200
    assert client.get(url, headers=company_headers).json()["fertilizer_substitution"] is None


# --------------------------------------------------------------------------- #
# Demo dataset (SRS 9)
# --------------------------------------------------------------------------- #
def test_demo_seed_is_idempotent_and_leaves_the_live_journey_open(
    db_session: Session, monkeypatch, tmp_path
) -> None:
    """Running the demo seed twice must leave exactly one of everything.

    It also checks what the live demo depends on: the Biskra date palm listing
    stays open with no offer, so steps 1 to 4 of the journey (photo, listing,
    match, offer) can be played in front of the jury.
    """
    from app.models.core import CompanyProfile
    from app.models.market import (
        BatchRecord,
        FertilizerOrder,
        FertilizerProduct,
        ImpactRecord,
        ProductionBatch,
        SoilProfile,
    )
    from seed import seed_demo, seed_market, seed_ref
    from tests.test_market import _NonClosingSession

    monkeypatch.setattr(storage, "LOCAL_ROOT", tmp_path / "uploads")
    for module in (seed_demo, seed_market, seed_ref):
        monkeypatch.setattr(module, "init_db", lambda: None)
        monkeypatch.setattr(module, "SessionLocal", lambda: _NonClosingSession(db_session))

    seed_demo.main()
    first_batch = db_session.execute(select(ProductionBatch)).scalars().one()
    first_slug = db_session.execute(
        select(FertilizerProduct.passport_slug).order_by(FertilizerProduct.id)
    ).scalars().first()

    seed_demo.main()

    def count(model) -> int:
        return len(db_session.execute(select(model)).scalars().unique().all())

    assert count(User) == len(seed_demo.ACCOUNTS)
    assert count(CompanyProfile) == 1
    assert count(SoilProfile) == len(seed_demo.SOILS)
    assert count(WasteListing) == len(seed_demo.LISTINGS)
    assert count(PurchaseOffer) == 1
    assert count(ProductionBatch) == 1
    assert count(BatchRecord) == len(seed_demo.BATCH_RECORDS)
    assert count(FertilizerProduct) == len(seed_demo.PRODUCTS)
    assert count(FertilizerOrder) == 1
    assert count(ImpactRecord) == 1

    # Nothing was rebuilt behind the demo operator's back.
    batch = db_session.execute(select(ProductionBatch)).scalars().one()
    assert batch.id == first_batch.id
    assert batch.batch_code == "DZ-2026-001"
    assert batch.status.value == "completed"
    assert db_session.execute(
        select(FertilizerProduct.passport_slug).order_by(FertilizerProduct.id)
    ).scalars().first() == first_slug

    listings = {
        listing.description.split("]")[0].removeprefix("[DEMO:"): listing
        for listing in db_session.execute(select(WasteListing)).scalars()
    }
    assert all(listing.is_demo for listing in listings.values())
    palm = listings["biskra-palm"]
    assert palm.status is ListingStatus.open
    assert palm.quantity_kg == 4000
    assert palm.disposal_method.value == "burned"
    assert palm.offers == []
    assert listings["blida-manure"].status.value == "collected"

    # One verified product and one cheaper unverified one (CA-8 needs both).
    products = db_session.execute(
        select(FertilizerProduct).order_by(FertilizerProduct.id)
    ).scalars().unique().all()
    verified = [product for product in products if product.lab_verified]
    assert len(verified) == 1
    cheaper = [product for product in products if not product.lab_verified][0]
    assert cheaper.price_per_kg_dzd < verified[0].price_per_kg_dzd

    # The order took its stock once, and the second run did not put it back.
    order = db_session.execute(select(FertilizerOrder)).scalars().one()
    assert order.status.value == "confirmed"
    assert order.total_dzd == round(order.quantity_kg * order.price_per_kg_dzd, 2)
    assert verified[0].stock_kg == seed_demo.PRODUCTS[0]["stock_kg"] - order.quantity_kg

    # The impact report of the collected transaction, with its substitution
    # filled in because a composition is verified (SRS 14).
    record = db_session.execute(select(ImpactRecord)).scalars().one()
    assert record.waste_valorised_kg == 2500
    # The manure would have been spread, not burned: nothing is claimed as
    # diverted (rule 13.14).
    assert record.waste_diverted_kg == 0.0
    assert record.disposal_method_declared == "spread"
    assert record.substitution["n_kg"] > 0
