"""Market-side models: production batches, quality, products, orders, impact.

Owned by the "market" work stream (SRS v2.0 sections 10.6, 10.7, 10.8, 11, 12).
Keep every fertilizer-side table in this file so the two feature branches never
edit the same module.

Units (SRS 10.1): quantities in kg, prices in DZD per kg, distances in km.

Cross-stream references
-----------------------
`batch_inputs.listing_id` and `impact_records.offer_id` point at
`waste_listings` and `purchase_offers`, which the supply stream declares in
app/models/supply.py. Both are real foreign keys, so every model module must be
imported before `Base.metadata.create_all()` runs: `app/db/base.py` and the
test fixtures already do that.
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
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import BatchStatus, OrderStatus, ProductClass
from app.db.base import Base
from app.models.core import User, WasteCategory  # noqa: F401  (resolve the relationships below)

__all__ = [
    "BatchInput",
    "BatchRecord",
    "EmissionFactor",
    "FertilizerOrder",
    "FertilizerProduct",
    "ImpactRecord",
    "ProcessTarget",
    "ProductionBatch",
    "SoilProfile",
]


class ProductionBatch(Base):
    """A set of materials mixed and processed together (SRS 1.7, 10.6).

    Carries the saved planner calculation: the figures shown to the company
    when it simulated the mix, kept as they were computed so the batch
    passport never re-derives them.
    """

    __tablename__ = "production_batches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # Readable unique identifier, format DZ-YYYY-NNN (SRS 12). Server-generated.
    batch_code: Mapped[str] = mapped_column(String(16), unique=True, index=True, nullable=False)
    company_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    process_type: Mapped[str] = mapped_column(String(48), nullable=False)
    status: Mapped[BatchStatus] = mapped_column(
        SAEnum(BatchStatus, name="batch_status", native_enum=False, validate_strings=True),
        default=BatchStatus.planned,
        nullable=False,
        index=True,
    )

    # --- saved calculation (IA-3). None when the mix could not be computed. ---
    cn: Mapped[float | None] = mapped_column(Float, nullable=True)
    moisture_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    warnings: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    suggestions: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    assumptions: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    # Target ranges used, with their source, so the passport can show them later.
    targets: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Business rule 13.6: unknown material or visible contamination blocks the
    # calculation until human verification.
    blocked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    started_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    inputs: Mapped[list[BatchInput]] = relationship(
        back_populates="batch", cascade="all, delete-orphan", order_by="BatchInput.id"
    )
    records: Mapped[list[BatchRecord]] = relationship(
        back_populates="batch", cascade="all, delete-orphan", order_by="BatchRecord.id"
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<ProductionBatch {self.batch_code} ({self.status})>"


class BatchInput(Base):
    """One material fed into a batch (SRS 10.6).

    Either bought through the platform (`listing_id` set, business rule 13.4)
    or entered by hand, in which case `manual_entry` marks it as such.
    """

    __tablename__ = "batch_inputs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    batch_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("production_batches.id", ondelete="CASCADE"), nullable=False, index=True
    )
    category_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("waste_categories.id"), nullable=False, index=True
    )
    #: The listing this material was bought through, or null when the company
    #: entered it by hand (`manual_entry`, business rule 13.4).
    listing_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("waste_listings.id"), nullable=True, index=True
    )
    quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    moisture_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    manual_entry: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    contamination_visible: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    # Where the waste came from, for the passport's "origin" stage (SRS 12.1).
    # Null for manually entered material: the origin is only known through a listing.
    origin_wilaya_id: Mapped[int | None] = mapped_column(
        SmallInteger, ForeignKey("wilayas.id"), nullable=True
    )

    batch: Mapped[ProductionBatch] = relationship(back_populates="inputs")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<BatchInput batch={self.batch_id} cat={self.category_id} {self.quantity_kg}kg>"


class BatchRecord(Base):
    """A transformation step recorded on a batch (RF-E7, passport stage 3)."""

    __tablename__ = "batch_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    batch_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("production_batches.id", ondelete="CASCADE"), nullable=False, index=True
    )
    step: Mapped[str] = mapped_column(String(160), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    batch: Mapped[ProductionBatch] = relationship(back_populates="records")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<BatchRecord {self.step}>"


class FertilizerProduct(Base):
    """A product published from a completed batch (RF-E8, SRS 10.6).

    `lab_verified` stays False until an admin validates the report
    (business rule 13.5, PATCH /admin/products/{id}/verify-lab). An unverified
    product can never rank first in a recommendation (IA-4).
    """

    __tablename__ = "fertilizer_products"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    batch_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("production_batches.id"), nullable=False, index=True
    )
    company_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # Copy of the batch code, so the passport reads one row (SRS 11).
    batch_code: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    # Public passport address (SRS 10.6, 12): printed under the QR code.
    passport_slug: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)

    name: Mapped[str] = mapped_column(String(160), nullable=False)
    product_class: Mapped[ProductClass] = mapped_column(
        SAEnum(ProductClass, name="product_class", native_enum=False, validate_strings=True),
        nullable=False,
        index=True,
    )
    price_per_kg_dzd: Mapped[float] = mapped_column(Float, nullable=False)
    stock_kg: Mapped[float] = mapped_column(Float, nullable=False)

    # --- laboratory composition (SRS 10.6; assumption of section 8) ---
    n_pct: Mapped[float] = mapped_column(Float, nullable=False)
    p_pct: Mapped[float] = mapped_column(Float, nullable=False)
    k_pct: Mapped[float] = mapped_column(Float, nullable=False)
    organic_matter_pct: Mapped[float] = mapped_column(Float, nullable=False)
    ph: Mapped[float] = mapped_column(Float, nullable=False)
    ec_ds_m: Mapped[float] = mapped_column(Float, nullable=False)

    lab_name: Mapped[str] = mapped_column(String(160), nullable=False)
    lab_report_path: Mapped[str] = mapped_column(String(512), nullable=False)
    lab_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    lab_verified_at: Mapped[dt.datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    batch: Mapped[ProductionBatch] = relationship(lazy="joined")
    #: The producing company's account; `company_user.company.name` is the
    #: business name shown on the passport, `company_user.wilaya` its wilaya.
    company_user: Mapped["User"] = relationship(lazy="joined")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<FertilizerProduct {self.name} ({self.product_class})>"


class FertilizerOrder(Base):
    """A buyer's order (RF-A6, SRS 10.7).

    `price_per_kg_dzd` and `total_dzd` are snapshots computed server-side
    (business rule 13.8); a later price change never rewrites a placed order.
    `stock_committed` records whether this order currently holds stock, so a
    cancellation restores exactly what was decremented (rule 13.7).
    """

    __tablename__ = "fertilizer_orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    buyer_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    product_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("fertilizer_products.id"), nullable=False, index=True
    )
    quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    price_per_kg_dzd: Mapped[float] = mapped_column(Float, nullable=False)
    total_dzd: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[OrderStatus] = mapped_column(
        SAEnum(OrderStatus, name="order_status", native_enum=False, validate_strings=True),
        default=OrderStatus.placed,
        nullable=False,
        index=True,
    )
    stock_committed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    confirmed_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    delivered_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    product: Mapped[FertilizerProduct] = relationship(lazy="joined")
    buyer: Mapped["User"] = relationship(lazy="joined")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<FertilizerOrder {self.id} {self.status} {self.total_dzd} DZD>"


class SoilProfile(Base):
    """A buyer's soil values, saved once and reused by the advisor (SRS 10.7).

    Every value is optional: RF-A1 allows "or unknown", and the advisor says so
    rather than guessing. `from_lab_test` separates a measured profile from a
    declared one.
    """

    __tablename__ = "soil_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    wilaya_id: Mapped[int | None] = mapped_column(
        SmallInteger, ForeignKey("wilayas.id"), nullable=True
    )
    ph: Mapped[float | None] = mapped_column(Float, nullable=True)
    ec_ds_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    organic_matter_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    texture: Mapped[str | None] = mapped_column(String(48), nullable=True)
    from_lab_test: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<SoilProfile user={self.user_id}>"


class ImpactRecord(Base):
    """Environmental result of one completed transaction (SRS 11, 14, IA-7).

    Computed once, when the collection is `collected` and the waste is used in
    a batch (business rule 13.11), and kept with the assumptions and factor
    version it was computed from, so a later factor change never silently
    rewrites a report already shown to a farmer.

    The `supplier_user_id`, `company_user_id`, `wilaya_id` and `category_code`
    columns are denormalised copies of the transaction's context. SRS 11 lists
    only `offer_id`, but GET /impact/me and GET /impact/national aggregate by
    actor, wilaya and category, and those joins would otherwise have to reach
    into the supply stream's tables on every request.
    """

    __tablename__ = "impact_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    #: One report per transaction: the unique index makes building it twice a
    #: no-op rather than a duplicate (business rule 13.11).
    offer_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("purchase_offers.id"), unique=True, nullable=False, index=True
    )
    batch_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("production_batches.id"), nullable=True, index=True
    )
    supplier_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id"), nullable=True, index=True
    )
    company_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id"), nullable=True, index=True
    )
    wilaya_id: Mapped[int | None] = mapped_column(
        SmallInteger, ForeignKey("wilayas.id"), nullable=True, index=True
    )
    category_code: Mapped[str | None] = mapped_column(String(48), nullable=True, index=True)

    waste_valorised_kg: Mapped[float] = mapped_column(Float, nullable=False)
    waste_diverted_kg: Mapped[float] = mapped_column(Float, nullable=False)
    # Declarative (business rule 13.14): the diverted indicator does not verify it.
    disposal_method_declared: Mapped[str | None] = mapped_column(String(16), nullable=True)
    transport_km: Mapped[float | None] = mapped_column(Float, nullable=True)
    transport_co2e_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    # Null while the product composition is not verified (SRS 14).
    substitution: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    assumptions: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    factors_version: Mapped[str] = mapped_column(String(32), nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<ImpactRecord offer={self.offer_id} {self.waste_valorised_kg}kg>"


class EmissionFactor(Base):
    """A configurable factor of the impact calculation (SRS 11, rule 13.13).

    Without a source the row stays `verified=False` and every report built on
    it is labelled indicative.
    """

    __tablename__ = "emission_factors"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(48), unique=True, index=True, nullable=False)
    value: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(32), nullable=False)
    source: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    updated_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    def __repr__(self) -> str:  # pragma: no cover
        return f"<EmissionFactor {self.code}={self.value} {self.unit} verified={self.verified}>"


class ProcessTarget(Base):
    """Target ranges of a transformation process, e.g. composting (IA-3).

    Reference data like any other: a range without a precise citation stays
    `verified=False`, and the planner labels its warnings indicative.
    """

    __tablename__ = "process_targets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    process_type: Mapped[str] = mapped_column(String(48), unique=True, index=True, nullable=False)
    cn_min: Mapped[float | None] = mapped_column(Float, nullable=True)
    cn_max: Mapped[float | None] = mapped_column(Float, nullable=True)
    moisture_min_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    moisture_max_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    source: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<ProcessTarget {self.process_type} C/N {self.cn_min}-{self.cn_max}>"


class ProductRecipe(Base):
    """Which waste categories make a product, and in what share (assistant).

    Reference data like `ProcessTarget`: the shares of a recipe are only as
    good as their citation, so a row without one stays `verified=False` and
    every plan built on it is labelled indicative. The assistant refuses to
    plan a sourcing run for a product that has no recipe here rather than
    invent a ratio.

    One row per (product_type, category): the rows of a product_type together
    should sum to 100, which `seed_market` asserts when it loads them.
    """

    __tablename__ = "product_recipes"
    __table_args__ = (UniqueConstraint("product_type", "category_id", name="uq_recipe_category"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    product_type: Mapped[str] = mapped_column(String(48), index=True, nullable=False)
    name_fr: Mapped[str] = mapped_column(String(120), nullable=False)
    description_fr: Mapped[str | None] = mapped_column(String(255), nullable=True)
    category_id: Mapped[int] = mapped_column(
        ForeignKey("waste_categories.id", ondelete="RESTRICT"), nullable=False
    )
    share_pct: Mapped[float] = mapped_column(Float, nullable=False)
    source: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    category: Mapped["WasteCategory"] = relationship(lazy="joined")

    def __repr__(self) -> str:  # pragma: no cover
        return f"<ProductRecipe {self.product_type} {self.share_pct}%>"
