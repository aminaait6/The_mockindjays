"""Reference data endpoints: GET /categories, /crops, /wilayas (SRS 10.2)."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import SUPPLIER

ENDPOINTS = ("/api/v1/categories", "/api/v1/crops", "/api/v1/wilayas")


def test_reference_endpoints_are_public(client: TestClient) -> None:
    """The registration form needs them before any token exists.

    The specification's 10.2 table marks these three "logged in", but a company
    must declare its accepted categories at registration (no other route sets a
    company profile) and a supplier must pick a wilaya. The only alternative was
    to copy both lists into the frontend, against the single-source rule of
    docs/data-sources.md. See the docstring of app/routers/ref.py.
    """
    for url in ENDPOINTS:
        response = client.get(url)
        assert response.status_code == 200, url
        assert isinstance(response.json(), list)


def test_reference_endpoints_still_answer_with_a_token(client: TestClient, auth_headers) -> None:
    headers = auth_headers(SUPPLIER)
    for url in ENDPOINTS:
        assert client.get(url, headers=headers).status_code == 200, url


def test_old_ref_prefix_is_gone(client: TestClient, auth_headers) -> None:
    headers = auth_headers(SUPPLIER)
    for url in ("/api/v1/ref/wilayas", "/api/v1/ref/waste-categories"):
        assert client.get(url, headers=headers).status_code == 404, url


def test_categories_carry_source_and_verified(client: TestClient, auth_headers) -> None:
    """SRS 7 / rule 13.10: a reference value without a source stays unverified."""
    headers = auth_headers(SUPPLIER)
    response = client.get("/api/v1/categories", headers=headers)
    assert response.status_code == 200, response.text
    categories = response.json()
    assert [c["code"] for c in categories] == ["date_palm_residue", "manure"]
    for category in categories:
        assert {"id", "code", "name_fr", "name_ar", "source", "verified"} <= set(category)
        assert category["verified"] is False
        assert category["source"]


def test_crops_are_listed(client: TestClient, auth_headers) -> None:
    headers = auth_headers(SUPPLIER)
    crops = client.get("/api/v1/crops", headers=headers).json()
    assert [c["code"] for c in crops] == ["date_palm", "olive"]
    assert crops[0]["name_ar"] == "نخيل التمر"


def test_wilayas_use_the_code_and_name_fields(client: TestClient, auth_headers) -> None:
    """SRS 10.2: GET /wilayas -> {code, name, lat, lng}."""
    headers = auth_headers(SUPPLIER)
    wilayas = client.get("/api/v1/wilayas", headers=headers).json()
    assert [w["code"] for w in wilayas] == [7, 15]
    first = wilayas[0]
    assert first["name"] == "Biskra"
    assert first["name_ar"] == "بسكرة"
    assert "id" not in first and "name_fr" not in first
    assert (first["lat"], first["lng"]) == (34.8504, 5.728)
