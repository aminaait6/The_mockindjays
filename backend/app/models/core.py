"""Core SQLAlchemy 2.0 models (typed, Postgres- and SQLite-compatible).

Deliberately avoids Postgres-only column types so the same models run on a
local SQLite file (dev.db) and on Supabase Postgres.

TODO (next iterations — one table per feature branch):
    - companies            : entreprises de transformation (raison sociale, NIF, wilaya, capacite)
    - waste_listings       : annonces de dechets publiees par les suppliers
    - purchase_offers      : offres d'achat des companies sur une annonce
    - waste_transactions   : transactions dechets confirmees (prix, tonnage, logistique)
    - production_batches   : lots de production de fertilisant chez une company
    - lab_tests            : analyses labo d'un lot (NPK, pH, C/N, metaux lourds)
    - fertilizer_products  : produits fertilisants mis en vente
    - fertilizer_orders    : commandes de fertilisant passees par les buyers
    - crops                : cultures (ble, datte, olivier...) pour les recommandations IA
    - category_pathways    : filieres dechet -> procede -> fertilisant (regles + refs agronomiques)
"""

from __future__ import annotations

import datetime as dt
import enum
import uuid

from sqlalchemy import (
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
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class UserRole(str, enum.Enum):
    """Who the user is in the circular loop."""

    supplier = "supplier"  # agriculteur qui vend ses dechets
    company = "company"    # entreprise qui transforme en fertilisant
    buyer = "buyer"        # agriculteur qui achete le fertilisant
    admin = "admin"


class User(Base):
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
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<User {self.email} ({self.role})>"


class Wilaya(Base):
    """Algerian province. `id` is the official wilaya code (1..69)."""

    __tablename__ = "wilayas"

    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True, autoincrement=False)
    name_fr: Mapped[str] = mapped_column(String(80), nullable=False)
    name_ar: Mapped[str] = mapped_column(String(80), nullable=False)
    lat: Mapped[float] = mapped_column(Float, nullable=False)
    lng: Mapped[float] = mapped_column(Float, nullable=False)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Wilaya {self.id} {self.name_fr}>"


class WasteCategory(Base):
    """A family of agricultural waste, with its typical carbon/nitrogen ratio range."""

    __tablename__ = "waste_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(48), unique=True, index=True, nullable=False)
    name_fr: Mapped[str] = mapped_column(String(120), nullable=False)
    typical_cn_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    typical_cn_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    source_ref: Mapped[str | None] = mapped_column(String(255), nullable=True)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<WasteCategory {self.code}>"
