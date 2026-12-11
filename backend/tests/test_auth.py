"""Auth flow: register -> login -> /me -> PATCH /me, plus the role guards.

Covers SRS v2.0 section 10.2 and RF-T1 / RF-T2.
"""

from __future__ import annotations

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.core.deps import require_role
from app.models.core import User
from tests.conftest import BUYER, COMPANY, SUPPLIER


def test_health_returns_ok(client: TestClient) -> None:
    for url in ("/health", "/api/v1/health"):
        response = client.get(url)
        assert response.status_code == 200
        assert response.json() == {"ok": True}


def test_register_returns_id_email_role(client: TestClient) -> None:
    response = client.post("/api/v1/auth/register", json=SUPPLIER)
    assert response.status_code == 201, response.text
    body = response.json()
    assert set(body) == {"id", "email", "role"}
    assert body["email"] == "farid.supplier@example.dz"  # normalised to lowercase
    assert body["role"] == "farmer"


def test_login_returns_token_role_and_expiry(client: TestClient) -> None:
    client.post("/api/v1/auth/register", json=SUPPLIER)
    response = client.post(
        "/api/v1/auth/login",
        json={"email": SUPPLIER["email"], "password": SUPPLIER["password"]},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert set(body) == {"access_token", "token_type", "expires_in", "role"}
    assert body["token_type"] == "bearer"
    assert body["expires_in"] > 0
    assert body["role"] == "farmer"
    assert body["access_token"]


def test_me_exposes_wilaya_position_and_no_secret(
    client: TestClient, auth_headers
) -> None:
    headers = auth_headers(SUPPLIER)
    response = client.get("/api/v1/auth/me", headers=headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["email"] == "farid.supplier@example.dz"
    assert body["wilaya"] == "Biskra"
    assert body["wilaya_code"] == 7
    assert (body["lat"], body["lng"]) == (34.85, 5.73)
    assert body["company"] is None
    assert body["is_active"] is True
    assert "password" not in body and "password_hash" not in body


def test_patch_me_updates_only_sent_fields(client: TestClient, auth_headers) -> None:
    headers = auth_headers(SUPPLIER)
    response = client.patch(
        "/api/v1/auth/me",
        json={"full_name": "Farid B.", "wilaya": "Tizi Ouzou"},
        headers=headers,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["full_name"] == "Farid B."
    assert body["wilaya"] == "Tizi Ouzou"
    assert body["wilaya_code"] == 15
    assert body["phone"] == SUPPLIER["phone"]  # untouched
    assert body["lat"] == SUPPLIER["lat"]


def test_patch_me_rejects_unknown_wilaya(client: TestClient, auth_headers) -> None:
    headers = auth_headers(SUPPLIER)
    response = client.patch("/api/v1/auth/me", json={"wilaya": "Atlantide"}, headers=headers)
    assert response.status_code == 422
    assert response.json()["code"] == "UNKNOWN_WILAYA"


def test_company_registration_stores_its_profile(client: TestClient, auth_headers) -> None:
    headers = auth_headers(COMPANY)
    body = client.get("/api/v1/auth/me", headers=headers).json()
    assert body["role"] == "company"
    assert body["company"] == {
        "name": "Exemple Compost",
        "accepted_categories": ["date_palm_residue", "manure"],
        "min_qty_kg": 1000,
        "max_distance_km": 150,
        "capacity_kg_month": 20000,
        # Everything the matcher needs was sent at registration, so the
        # frontend does not send this company to the onboarding form.
        "criteria_complete": True,
    }


def test_company_role_without_profile_is_rejected(client: TestClient) -> None:
    payload = {key: value for key, value in COMPANY.items() if key != "company"}
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 422
    assert response.json()["code"] == "COMPANY_PROFILE_REQUIRED"


def test_company_profile_on_another_role_is_rejected(client: TestClient) -> None:
    payload = {**BUYER, "company": COMPANY["company"]}
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 422
    assert response.json()["code"] == "COMPANY_PROFILE_NOT_ALLOWED"


def test_company_with_unknown_category_is_rejected(client: TestClient) -> None:
    payload = {
        **COMPANY,
        "company": {**COMPANY["company"], "accepted_categories": ["moon_dust"]},
    }
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 422
    assert response.json()["code"] == "UNKNOWN_CATEGORY"


def test_admin_cannot_self_register(client: TestClient) -> None:
    """RF-T1: role choice at registration, except admin."""
    payload = {**SUPPLIER, "role": "admin"}
    response = client.post("/api/v1/auth/register", json=payload)
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "VALIDATION_ERROR"
    assert "admin" in body["detail"]


def test_unknown_role_is_rejected(client: TestClient) -> None:
    response = client.post("/api/v1/auth/register", json={**SUPPLIER, "role": "mayor"})
    assert response.status_code == 422


def test_short_password_is_rejected(client: TestClient) -> None:
    response = client.post("/api/v1/auth/register", json={**SUPPLIER, "password": "court"})
    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


def test_duplicate_email_is_rejected(client: TestClient) -> None:
    assert client.post("/api/v1/auth/register", json=SUPPLIER).status_code == 201
    duplicate = client.post("/api/v1/auth/register", json=SUPPLIER)
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "EMAIL_EXISTS"


def test_login_with_wrong_password_fails(client: TestClient) -> None:
    client.post("/api/v1/auth/register", json=SUPPLIER)
    bad = client.post(
        "/api/v1/auth/login",
        json={"email": SUPPLIER["email"], "password": "mauvais-mot-de-passe"},
    )
    assert bad.status_code == 401
    assert bad.json()["code"] == "INVALID_CREDENTIALS"


def test_me_without_token_is_unauthorized(client: TestClient) -> None:
    anonymous = client.get("/api/v1/auth/me")
    assert anonymous.status_code == 401
    assert anonymous.json()["code"] == "TOKEN_INVALID"
    bad_token = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer not-a-jwt"})
    assert bad_token.status_code == 401


def test_suspended_account_is_refused(client: TestClient, db_session, auth_headers) -> None:
    """RF-M1: a suspended account can neither log in nor use its old token."""
    headers = auth_headers(SUPPLIER)
    user = db_session.query(User).filter(User.email == "farid.supplier@example.dz").one()
    user.is_active = False
    db_session.commit()

    with_old_token = client.get("/api/v1/auth/me", headers=headers)
    assert with_old_token.status_code == 403
    assert with_old_token.json()["code"] == "ACCOUNT_SUSPENDED"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": SUPPLIER["email"], "password": SUPPLIER["password"]},
    )
    assert login.status_code == 403


def test_require_role_allows_and_rejects(client: TestClient, auth_headers) -> None:
    """A supplier token may reach a supplier route but not a company-only route."""
    guard_app: FastAPI = client.app  # type: ignore[assignment]

    @guard_app.get("/_test/company-only")
    def company_only(user: User = Depends(require_role("company"))) -> dict[str, str]:
        return {"ok": user.email}

    @guard_app.get("/_test/farmer-or-admin")
    def farmer_or_admin(user: User = Depends(require_role("farmer", "admin"))) -> dict[str, str]:
        return {"ok": user.email}

    headers = auth_headers(SUPPLIER)

    allowed = client.get("/_test/farmer-or-admin", headers=headers)
    assert allowed.status_code == 200, allowed.text

    rejected = client.get("/_test/company-only", headers=headers)
    assert rejected.status_code == 403, rejected.text
    assert rejected.json()["code"] == "ROLE_NOT_ALLOWED"

    assert client.get("/_test/company-only").status_code == 401
