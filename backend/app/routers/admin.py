"""Administration endpoints - SRS v2.0 section 10.9 (`/admin`).

Only the user and statistics endpoints are here; `PATCH
/admin/products/{id}/verify-lab` lives with the products it verifies
(`app/routers/products.py`, market stream).

An admin is created by a migration or by hand, never by self-registration
(SRS 10.2): there is no endpoint to create one.
"""

from __future__ import annotations

import datetime as dt
import uuid

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import require_role
from app.core.enums import (
    BatchStatus,
    CollectionStatus,
    ListingStatus,
    OfferStatus,
    OrderStatus,
    UserRole,
)
from app.core.errors import ApiError, ErrorCode
from app.core.pagination import Page, PageParams, paginate
from app.db.session import get_db
from app.models.core import User
from app.models.market import FertilizerOrder, FertilizerProduct, ImpactRecord, ProductionBatch
from app.models.supply import PurchaseOffer, WasteListing

router = APIRouter(prefix="/admin", tags=["admin"])


class AdminUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str
    role: UserRole
    wilaya: str | None = None
    phone: str | None = None
    is_active: bool
    created_at: dt.datetime

    @classmethod
    def from_user(cls, user: User) -> "AdminUserOut":
        return cls(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            role=user.role,
            wilaya=user.wilaya.name_fr if user.wilaya else None,
            phone=user.phone,
            is_active=user.is_active,
            created_at=user.created_at,
        )


class ActiveIn(BaseModel):
    is_active: bool = Field(description="false suspends the account (SRS 10.9)")


class AdminStatsOut(BaseModel):
    """Platform figures, each one counted in SQL (RF-A3)."""

    users: dict[str, int]
    listings: dict[str, int]
    offers: dict[str, int]
    batches: dict[str, int]
    products: dict[str, int]
    orders: dict[str, int]
    waste_kg: dict[str, float]
    note: str


STATS_NOTE = (
    "Counted from the platform's own records. The waste figures come from the impact reports, "
    "so they only cover transactions collected and used in a batch (rule 13.11)."
)


def _count_by(db: Session, column, enum_type) -> dict[str, int]:
    """`{status: count}` with every status of the enum present, even at 0."""
    rows = db.execute(select(column, func.count()).group_by(column)).all()
    counts = {member.value: 0 for member in enum_type}
    for value, count in rows:
        key = value.value if hasattr(value, "value") else str(value)
        counts[key] = int(count)
    counts["total"] = sum(count for key, count in counts.items() if key != "total")
    return counts


@router.get("/users", response_model=Page[AdminUserOut])
def list_users(
    params: PageParams = Depends(),
    role: UserRole | None = Query(default=None),
    is_active: bool | None = Query(default=None),
    q: str | None = Query(default=None, description="Search in the email or the name"),
    admin: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> Page:
    """The user accounts, newest first (RF-A1)."""
    stmt = select(User)
    if role is not None:
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active.is_(is_active))
    if q:
        pattern = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            func.lower(User.email).like(pattern) | func.lower(User.full_name).like(pattern)
        )

    page = paginate(db, stmt.order_by(User.created_at.desc()), params)
    return Page(
        items=[AdminUserOut.from_user(user) for user in page.items],
        total=page.total,
        page=page.page,
        page_size=page.page_size,
    )


@router.patch("/users/{user_id}/active", response_model=AdminUserOut)
def set_user_active(
    user_id: uuid.UUID,
    payload: ActiveIn,
    admin: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> AdminUserOut:
    """Suspend or reinstate an account (RF-A2).

    A suspended account keeps its data and its history; it can no longer log
    in (401 at login, 403 with an existing token).
    """
    user = db.get(User, user_id)
    if user is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Utilisateur introuvable", code=ErrorCode.NOT_FOUND,
            en="User not found",
        )
    if user.id == admin.id:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "Un administrateur ne peut pas suspendre son propre compte",
            code=ErrorCode.CONFLICT,
            en="An administrator cannot suspend their own account",
        )
    user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    return AdminUserOut.from_user(user)


@router.get("/stats", response_model=AdminStatsOut)
def platform_stats(
    admin: User = Depends(require_role(UserRole.admin)),
    db: Session = Depends(get_db),
) -> AdminStatsOut:
    """Platform statistics (RF-A3), each figure aggregated in SQL."""
    users = _count_by(db, User.role, UserRole)
    users["suspended"] = int(
        db.execute(select(func.count()).select_from(User).where(User.is_active.is_(False))).scalar()
        or 0
    )

    listings = _count_by(db, WasteListing.status, ListingStatus)
    listings["kg_published"] = round(
        float(db.execute(select(func.sum(WasteListing.quantity_kg))).scalar() or 0), 2
    )

    offers = _count_by(db, PurchaseOffer.status, OfferStatus)
    offers["collected"] = int(
        db.execute(
            select(func.count())
            .select_from(PurchaseOffer)
            .where(PurchaseOffer.collection_status == CollectionStatus.collected)
        ).scalar()
        or 0
    )

    products_total = int(
        db.execute(select(func.count()).select_from(FertilizerProduct)).scalar() or 0
    )
    products_verified = int(
        db.execute(
            select(func.count())
            .select_from(FertilizerProduct)
            .where(FertilizerProduct.lab_verified.is_(True))
        ).scalar()
        or 0
    )

    valorised, diverted = db.execute(
        select(func.sum(ImpactRecord.waste_valorised_kg), func.sum(ImpactRecord.waste_diverted_kg))
    ).one()

    return AdminStatsOut(
        users=users,
        listings=listings,
        offers=offers,
        batches=_count_by(db, ProductionBatch.status, BatchStatus),
        products={
            "total": products_total,
            "lab_verified": products_verified,
            "lab_pending": products_total - products_verified,
        },
        orders=_count_by(db, FertilizerOrder.status, OrderStatus),
        waste_kg={
            "valorised": round(float(valorised or 0), 2),
            "diverted": round(float(diverted or 0), 2),
        },
        note=STATS_NOTE,
    )
