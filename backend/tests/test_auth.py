"""Auth flow: register -> login -> /me, plus the require_role guard."""

from __future__ import annotations

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.core.deps import require_role
from app.models.core import User

SUPPLIER = {
    "email": "Farid.Supplier@Example.dz",
    "password": "motdepasse123",
    "role": "supplier",
    "full_name": "Farid Benali",
    "phone": "+213661000000",
    "wilaya_id": 7,
}


def test_health(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_register_login_me_flow(client: TestClient) -> None:
    # --- register ---
    register = client.post("/api/v1/auth/register", json=SUPPLIER)
    assert register.status_code == 201, register.text
    body = register.json()
    assert body["access_token"]
    assert body["user"]["email"] == "farid.supplier@example.dz"  # normalised to lowercase
    assert body["user"]["role"] == "supplier"
    assert "password" not in body["user"] and "password_hash" not in body["user"]

    # --- login ---
    login = client.post(
        "/api/v1/auth/login",
        json={"email": SUPPLIER["email"], "password": SUPPLIER["password"]},
    )
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]
    assert token

    # --- me ---
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200, me.text
    assert me.json()["email"] == "farid.supplier@example.dz"
    assert me.json()["id"] == body["user"]["id"]


def test_duplicate_email_is_rejected(client: TestClient) -> None:
    assert client.post("/api/v1/auth/register", json=SUPPLIER).status_code == 201
    duplicate = client.post("/api/v1/auth/register", json=SUPPLIER)
    assert duplicate.status_code == 409
    assert "deja" in duplicate.json()["detail"]


def test_login_with_wrong_password_fails(client: TestClient) -> None:
    client.post("/api/v1/auth/register", json=SUPPLIER)
    bad = client.post(
        "/api/v1/auth/login",
        json={"email": SUPPLIER["email"], "password": "mauvais-mot-de-passe"},
    )
    assert bad.status_code == 401


def test_me_without_token_is_unauthorized(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401
    bad_token = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer not-a-jwt"})
    assert bad_token.status_code == 401


def test_require_role_allows_and_rejects(client: TestClient) -> None:
    """A supplier token may reach a supplier route but not a company-only route."""
    # Mount two throwaway guarded routes on the app under test.
    guard_app: FastAPI = client.app  # type: ignore[assignment]

    @guard_app.get("/_test/company-only")
    def company_only(user: User = Depends(require_role("company"))) -> dict[str, str]:
        return {"ok": user.email}

    @guard_app.get("/_test/supplier-or-admin")
    def supplier_or_admin(user: User = Depends(require_role("supplier", "admin"))) -> dict[str, str]:
        return {"ok": user.email}

    token = client.post("/api/v1/auth/register", json=SUPPLIER).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    allowed = client.get("/_test/supplier-or-admin", headers=headers)
    assert allowed.status_code == 200, allowed.text

    rejected = client.get("/_test/company-only", headers=headers)
    assert rejected.status_code == 403, rejected.text
    assert "company" in rejected.json()["detail"]

    assert client.get("/_test/company-only").status_code == 401
