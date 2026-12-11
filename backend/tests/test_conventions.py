"""SRS v2.0 section 10.1 conventions: error shape, enums, pagination helper."""

from __future__ import annotations

import pytest
from fastapi import Depends, FastAPI, status
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core import enums
from app.core.errors import ApiError, ErrorCode, default_code_for_status
from app.core.pagination import DEFAULT_PAGE_SIZE, Page, PageParams, empty_page, paginate
from app.db.session import get_db
from app.models.core import Wilaya
from app.schemas.ref import WilayaOut
from tests.conftest import SUPPLIER

# --------------------------------------------------------------------------- #
# Error format: {"detail", "code"} on every error.
# --------------------------------------------------------------------------- #


def test_error_body_has_exactly_detail_and_code(client: TestClient) -> None:
    cases = [
        client.get("/api/v1/auth/me"),  # 401, raised by a dependency
        client.get("/api/v1/does-not-exist"),  # 404, raised by Starlette's router
        client.post("/api/v1/auth/register", json={"email": "not-an-email"}),  # 422
    ]
    for response in cases:
        body = response.json()
        assert set(body) == {"detail", "code"}, response.request.url
        assert isinstance(body["detail"], str) and body["detail"]
        assert body["code"].isupper()


def test_validation_detail_names_the_offending_field(client: TestClient) -> None:
    response = client.post("/api/v1/auth/register", json={"email": "farid@example.dz"})
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "VALIDATION_ERROR"
    assert "password" in body["detail"] and "role" in body["detail"]


def test_method_not_allowed_keeps_the_shape(client: TestClient) -> None:
    response = client.delete("/api/v1/auth/login")
    assert response.status_code == 405
    assert set(response.json()) == {"detail", "code"}


def test_api_error_defaults_its_code() -> None:
    assert ApiError(status.HTTP_409_CONFLICT, "boom").code == ErrorCode.CONFLICT
    assert ApiError(status.HTTP_404_NOT_FOUND, "boom").code == ErrorCode.NOT_FOUND
    assert ApiError(418, "teapot").code == ErrorCode.BAD_REQUEST
    assert default_code_for_status(503) == ErrorCode.SERVER_ERROR
    assert ApiError(409, "boom", code="LISTING_NOT_OPEN").code == "LISTING_NOT_OPEN"


# --------------------------------------------------------------------------- #
# Enumerated values (SRS 10.1).
# --------------------------------------------------------------------------- #

EXPECTED_ENUMS = {
    # One farmer role, not a supplier and a buyer: see docs/decisions.md.
    "UserRole": ["farmer", "company", "admin"],
    "ListingStatus": ["open", "reserved", "collected", "closed"],
    "OfferStatus": ["pending", "accepted", "rejected", "withdrawn"],
    "CollectionStatus": ["pending", "scheduled", "collected"],
    "BatchStatus": ["planned", "in_progress", "completed"],
    "ProductClass": ["compost", "amendment", "fertilizer"],
    "OrderStatus": ["placed", "confirmed", "delivered", "cancelled"],
    "DisposalMethod": ["burned", "dumped", "spread", "other", "unknown"],
}


@pytest.mark.parametrize(("name", "values"), EXPECTED_ENUMS.items())
def test_enum_values_match_the_spec(name: str, values: list[str]) -> None:
    enum_cls = getattr(enums, name)
    assert [member.value for member in enum_cls] == values
    # A str-mixin enum compares equal to its wire value.
    assert enum_cls(values[0]) == values[0]


def test_admin_is_not_a_self_service_role() -> None:
    assert enums.UserRole.admin not in enums.SELF_SERVICE_ROLES
    assert len(enums.SELF_SERVICE_ROLES) == 2


def test_status_transitions_are_forward_only() -> None:
    """Business rules 13.3, 13.5 and 13.7."""
    assert enums.COLLECTION_TRANSITIONS[enums.CollectionStatus.collected] == frozenset()
    assert enums.CollectionStatus.pending not in (
        enums.COLLECTION_TRANSITIONS[enums.CollectionStatus.scheduled]
    )
    assert enums.BATCH_TRANSITIONS[enums.BatchStatus.completed] == frozenset()
    assert enums.ORDER_TRANSITIONS[enums.OrderStatus.delivered] == frozenset()
    assert enums.DIVERTED_DISPOSAL_METHODS == frozenset(
        {enums.DisposalMethod.burned, enums.DisposalMethod.dumped}
    )


# --------------------------------------------------------------------------- #
# Pagination: ?page=&page_size= -> {items,total,page,page_size}.
# --------------------------------------------------------------------------- #


def test_paginate_windows_the_rows_and_counts_all(db_session: Session) -> None:
    db_session.add_all(
        Wilaya(id=code, name_fr=f"W{code}", name_ar="و", lat=0.0, lng=0.0)
        for code in range(50, 56)
    )
    db_session.commit()

    stmt = select(Wilaya).order_by(Wilaya.id)
    total_rows = len(list(db_session.execute(stmt).scalars()))

    first = paginate(db_session, stmt, PageParams(page=1, page_size=2), WilayaOut)
    assert first.total == total_rows
    assert first.page == 1 and first.page_size == 2
    assert [item.code for item in first.items] == [7, 15]

    second = paginate(db_session, stmt, PageParams(page=2, page_size=2), WilayaOut)
    assert [item.code for item in second.items] == [50, 51]

    beyond = paginate(db_session, stmt, PageParams(page=99, page_size=2), WilayaOut)
    assert beyond.items == [] and beyond.total == total_rows


def test_page_params_defaults_and_bounds(client: TestClient, auth_headers) -> None:
    assert PageParams().page == 1
    assert PageParams().page_size == DEFAULT_PAGE_SIZE

    guard_app: FastAPI = client.app  # type: ignore[assignment]

    @guard_app.get("/_test/paged", response_model=Page[WilayaOut])
    def paged(params: PageParams = Depends(), db: Session = Depends(get_db)) -> Page:
        return paginate(db, select(Wilaya).order_by(Wilaya.id), params, WilayaOut)

    headers = auth_headers(SUPPLIER)
    default = client.get("/_test/paged", headers=headers).json()
    assert set(default) == {"items", "total", "page", "page_size"}
    assert default["page"] == 1 and default["page_size"] == DEFAULT_PAGE_SIZE
    assert default["total"] == 2

    sized = client.get("/_test/paged?page=2&page_size=1", headers=headers).json()
    assert sized["page"] == 2 and sized["page_size"] == 1
    assert [item["code"] for item in sized["items"]] == [15]

    rejected = client.get("/_test/paged?page=0", headers=headers)
    assert rejected.status_code == 422
    assert rejected.json()["code"] == "VALIDATION_ERROR"

    too_big = client.get("/_test/paged?page_size=500", headers=headers)
    assert too_big.status_code == 422


def test_empty_page_keeps_the_envelope() -> None:
    page = empty_page(PageParams(page=3, page_size=5))
    assert page.model_dump() == {"items": [], "total": 0, "page": 3, "page_size": 5}
