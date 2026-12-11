"""Core SQLAlchemy 2.0 models (typed, Postgres- and SQLite-compatible).

Shared foundation owned by nobody in particular: accounts, company profiles and
reference data. Deliberately avoids Postgres-only column types so the same
models run on a local SQLite file (dev.db) and on Supabase Postgres.

Reference data integrity (SRS v2.0 section 7, business rule 13.10): every
reference row carries a `source` and a `verified` flag. A row without a precise
citation stays `verified=False`, and the UI must present its values as
"indicative".

Units (SRS 10.1): quantities in kg, prices in DZD per kg, distances in km.

TODO (next iterations — one table per feature branch):
    supply side (app/models/supply.py)
    - waste_listings       : annonces de dechets (dont disposal_method, SRS 11)
    - purchase_offers      : offres d'achat des companies sur une annonce
    - impact_records       : bilan environnemental d'une transaction (SRS 11)
    market side (app/models/market.py)
    - production_batches   : lots de production (dont batch_code DZ-YYYY-NNN)
    - batch_inputs         : matieres entrantes d'un lot
    - batch_records        : etapes de transformation enregistrees
    - fertilizer_products  : produits publies depuis un lot termine
    - fertilizer_orders    : commandes passees par les buyers
    reference data (this file, with a source on every row)
    - crop_profiles        : besoins par culture et par stade, tolerance a la salinite
    - resource_calendar    : calendrier de disponibilite par categorie et wilaya (SRS 11)
    - emission_factors     : facteurs d'emission du calcul d'impact (SRS 11)
"""

from __future__ import annotations

import datetime as dt
import uuid

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum as SAEnum,
    Float,
    ForeignKey,
    Integer,
    SmallInteger,
    String,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import UserRole
from app.db.base import Base

# Re-exported so `from app.models.core import UserRole` keeps working; the
# single source of truth is app/core/enums.py (SRS 10.1).
__all__ = ["CompanyProfile", "Crop", "User", "UserRole", "WasteCategory", "Wilaya"]


class User(Base):
    """An account. One row per actor; `admin` accounts are never self-registered."""

    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        SAEnum(UserRole, name="user_role", native_enum=False, validate_strings=True),
        nullable=False,
    )
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    wilaya_id: Mapped[int | None] = mapped_column(
        SmallInteger, ForeignKey("wilayas.id"), nullable=True, index=True
    )
    # Map position of the farm or plant (SRS 10.2 register: lat, lng).
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Admin can suspend or reactivate an account (RF-M1, PATCH /admin/users/{id}/active).
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    wilaya: Mapped[Wilaya | None] = relationship(lazy="joined")
    company: Mapped[CompanyProfile | None] = relationship(
        back_populates="user", lazy="joined", cascade="all, delete-orphan", uselist=False
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<User {self.email} ({self.role})>"


class CompanyProfile(Base):
    """Processing company's matching criteria (RF-E1, SRS 10.2 register).

    One row per `company` user. These values are the hard rules of the Circular
    Matcher (IA-2): a listing outside the accepted categories, below
    `min_qty_kg` or beyond `max_distance_km` is not proposed. The plant position
    is the owning user's `lat` / `lng`.
    """

    __tablename__ = "company_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    # Waste category codes this company accepts, e.g. ["date_palm_residue", "manure"].
    # JSON list rather than an association table: the matcher reads it whole,
    # and the column behaves the same on SQLite and on Postgres.
    accepted_categories: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    min_qty_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_distance_km: Mapped[float | None] = mapped_column(Float, nullable=True)
    capacity_kg_month: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    user: Mapped[User] = relationship(back_populates="company")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<CompanyProfile {self.name}>"


class Wilaya(Base):
    """Algerian province. `id` is the official wilaya code (1..69)."""

    __tablename__ = "wilayas"

    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True, autoincrement=False)
    name_fr: Mapped[str] = mapped_column(String(80), nullable=False)
    name_ar: Mapped[str] = mapped_column(String(80), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)
    source: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Wilaya {self.id} {self.name_fr}>"


class WasteCategory(Base):
    """A family of agricultural waste, with its typical carbon/nitrogen range.

    `typical_cn_min` / `typical_cn_max` feed the production assistant (IA-3).
    They are reference data: while `verified` is false the API and UI present
    them as indicative and the planner answers "analysis required".
    """

    __tablename__ = "waste_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(48), unique=True, index=True, nullable=False)
    name_fr: Mapped[str] = mapped_column(String(120), nullable=False)
    name_ar: Mapped[str] = mapped_column(String(120), nullable=False)
    typical_cn_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    typical_cn_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    typical_moisture_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    source: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<WasteCategory {self.code}>"


class Crop(Base):
    """A target crop the fertilization advisor reasons about (RF-A1, IA-4).

    Only identity here. Per-stage needs and salinity tolerance belong in a
    future `crop_profiles` table, and SRS section 19 requires each of those
    values to arrive with its source; none is invented in code.
    """

    __tablename__ = "crops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(48), unique=True, index=True, nullable=False)
    name_fr: Mapped[str] = mapped_column(String(120), nullable=False)
    name_ar: Mapped[str] = mapped_column(String(120), nullable=False)
    source: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Crop {self.code}>"
