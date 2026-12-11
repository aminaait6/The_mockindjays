"""Pytest fixtures: isolated in-memory SQLite database + API client."""

from __future__ import annotations

from collections.abc import Callable, Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

# Every model module must be imported here, or its tables are missing in tests.
import app.models.core  # noqa: F401  (register mappers before create_all)
import app.models.market  # noqa: F401
import app.models.supply  # noqa: F401
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models.core import Crop, WasteCategory, Wilaya

#: A valid registration body for each self-service role (SRS 10.2).
#:
#: SUPPLIER and BUYER are both `farmer` accounts: since the supplier and buyer
#: roles merged into one, the two names say what each farm does in a test —
#: one sells its residue, the other buys the fertilizer — not what role it
#: holds. Keeping them apart is what lets a test check that one farmer cannot
#: touch another farmer's listing.
SUPPLIER = {
    "email": "Farid.Supplier@Example.dz",
    "password": "motdepasse123",
    "role": "farmer",
    "full_name": "Farid Benali",
    "phone": "+213661000000",
    "wilaya": "Biskra",
    "lat": 34.85,
    "lng": 5.73,
}

BUYER = {
    "email": "amina.buyer@example.dz",
    "password": "motdepasse123",
    "role": "farmer",
    "full_name": "Amina Haddad",
    "wilaya": "Tizi Ouzou",
}

COMPANY = {
    "email": "contact@exemple-compost.dz",
    "password": "motdepasse123",
    "role": "company",
    "full_name": "Manager",
    "wilaya": "Biskra",
    "lat": 34.85,
    "lng": 5.73,
    "company": {
        "name": "Exemple Compost",
        "accepted_categories": ["date_palm_residue", "manure"],
        "min_qty_kg": 1000,
        "max_distance_km": 150,
        "capacity_kg_month": 20000,
    },
}


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    session = TestingSession()
    _seed_reference(session)
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


def _seed_reference(session: Session) -> None:
    """Minimal reference data: registration resolves `wilaya` and category codes."""
    session.add_all(
        [
            Wilaya(
                id=7, name_fr="Biskra", name_ar="بسكرة", lat=34.8504, lng=5.7280,
                source="test fixture", verified=False,
            ),
            Wilaya(
                id=15, name_fr="Tizi Ouzou", name_ar="تيزي وزو", lat=36.7118, lng=4.0458,
                source="test fixture", verified=False,
            ),
            WasteCategory(
                code="date_palm_residue", name_fr="Palmes de dattier", name_ar="مخلفات النخيل",
                typical_cn_min=40.0, typical_cn_max=90.0, source="test fixture", verified=False,
            ),
            WasteCategory(
                code="manure", name_fr="Fumier", name_ar="روث الحيوانات",
                typical_cn_min=15.0, typical_cn_max=25.0, source="test fixture", verified=False,
            ),
            Crop(
                code="date_palm", name_fr="Palmier dattier", name_ar="نخيل التمر",
                source="test fixture", verified=True,
            ),
            Crop(
                code="olive", name_fr="Olivier", name_ar="الزيتون",
                source="test fixture", verified=True,
            ),
        ]
    )
    session.commit()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def auth_headers(client: TestClient) -> Callable[[dict], dict[str, str]]:
    """Register a user from a body, log in, and return its Authorization header."""

    def _headers(payload: dict) -> dict[str, str]:
        created = client.post("/api/v1/auth/register", json=payload)
        assert created.status_code == 201, created.text
        login = client.post(
            "/api/v1/auth/login",
            json={"email": payload["email"], "password": payload["password"]},
        )
        assert login.status_code == 200, login.text
        return {"Authorization": f"Bearer {login.json()['access_token']}"}

    return _headers
