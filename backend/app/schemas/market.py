"""Pydantic schemas for the market side (SRS v2.0 sections 10.6, 10.7, 10.8, 12).

Units everywhere: quantities in kg, prices in DZD per kg, distances in km,
percentages as 0-100.
"""

from __future__ import annotations

import datetime as dt
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.core.enums import BatchStatus, OrderStatus, ProductClass

# --------------------------------------------------------------------------- #
# 10.6 — batch planning
# --------------------------------------------------------------------------- #


class PlanInputIn(BaseModel):
    """One material of a simulated mix."""

    category_id: int
    quantity_kg: float = Field(gt=0, description="Quantity of this material, in kg")
    moisture_pct: float | None = Field(
        default=None, ge=0, le=100, description="Measured moisture, overriding the reference value"
    )
    # Not in the SRS request body, but business rule 6 cannot be applied
    # without it: a visibly contaminated material blocks the calculation.
    # Set from the listing's AI result once the supply stream exposes it.
    contamination_visible: bool = Field(
        default=False, description="Contamination visible signalée sur cette matière (règle 6)"
    )


class TargetsIn(BaseModel):
    """Optional override of the process target ranges (SRS 10.6 `targets`)."""

    cn_min: float | None = Field(default=None, gt=0)
    cn_max: float | None = Field(default=None, gt=0)
    moisture_min_pct: float | None = Field(default=None, ge=0, le=100)
    moisture_max_pct: float | None = Field(default=None, ge=0, le=100)


class BatchPlanIn(BaseModel):
    """POST /batches/plan — nothing is saved."""

    process_type: str = Field(min_length=2, max_length=48, examples=["composting"])
    targets: TargetsIn | None = None
    inputs: list[PlanInputIn] = Field(min_length=1)


class BatchPlanOut(BaseModel):
    """The planner's answer (IA-3). `cn`/`moisture_pct` are null when the data
    does not support a number — the UI then shows "analysis required"."""

    cn: float | None = Field(default=None, description="C/N of the mix")
    moisture_pct: float | None = Field(default=None, description="Moisture of the mix, in %")
    warnings: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    blocked: bool = Field(
        default=False, description="True when a material is unknown or visibly contaminated (rule 6)"
    )
    targets: dict[str, Any] | None = Field(
        default=None, description="Target ranges used, with their source"
    )
    disclaimer: str


# --------------------------------------------------------------------------- #
# 10.6 — batches
# --------------------------------------------------------------------------- #


class BatchInputIn(PlanInputIn):
    """One material of a saved batch. `listing_id` links it to a purchase."""

    listing_id: int | None = Field(
        default=None, description="Waste listing bought through the platform (business rule 4)"
    )


class BatchCreateIn(BaseModel):
    """POST /batches."""

    process_type: str = Field(min_length=2, max_length=48, examples=["composting"])
    inputs: list[BatchInputIn] = Field(min_length=1)


class BatchInputOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    category_id: int
    category_code: str | None = None
    listing_id: int | None = None
    quantity_kg: float
    moisture_pct: float | None = None
    manual_entry: bool = Field(description="Material entered by hand, not bought on the platform")
    contamination_visible: bool = False


class BatchRecordIn(BaseModel):
    """POST /batches/{id}/records."""

    step: str = Field(min_length=2, max_length=160, examples=["Mixing and piling"])
    notes: str | None = Field(default=None, max_length=2000)


class BatchRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    step: str
    notes: str | None = None
    created_at: dt.datetime


class BatchStatusIn(BaseModel):
    """PATCH /batches/{id}/status — forward only (business rule 13.5)."""

    status: BatchStatus


class BatchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    batch_code: str
    process_type: str
    status: BatchStatus
    cn: float | None = None
    moisture_pct: float | None = None
    warnings: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    targets: dict[str, Any] | None = None
    blocked: bool = False
    total_quantity_kg: float = 0.0
    created_at: dt.datetime
    completed_at: dt.datetime | None = None
    disclaimer: str


class BatchDetailOut(BatchOut):
    """GET /batches/{id}: the batch, its inputs and its log."""

    inputs: list[BatchInputOut] = Field(default_factory=list)
    records: list[BatchRecordOut] = Field(default_factory=list)


# --------------------------------------------------------------------------- #
# 10.6 — products
# --------------------------------------------------------------------------- #


class CompositionOut(BaseModel):
    """Laboratory composition of a product (SRS 10.6)."""

    n_pct: float
    p_pct: float
    k_pct: float
    organic_matter_pct: float
    ph: float
    ec_ds_m: float


class LabStatusOut(BaseModel):
    """Laboratory report status. `verified` is set by an admin (rule 13.5)."""

    name: str
    verified: bool
    verified_at: dt.datetime | None = None


class ProductOut(BaseModel):
    id: int
    batch_id: int
    batch_code: str
    passport_slug: str
    passport_path: str = Field(description="Public passport address, for the QR code")
    name: str
    product_class: ProductClass
    price_per_kg_dzd: float
    stock_kg: float
    composition: CompositionOut
    lab: LabStatusOut
    lab_verified: bool = Field(description="Shortcut on lab.verified, as in SRS 10.6")
    company_name: str | None = None
    wilaya: str | None = None
    created_at: dt.datetime


class ProductUpdateIn(BaseModel):
    """PATCH /products/{id} — the owning company may change price and stock."""

    price_per_kg_dzd: float | None = Field(default=None, gt=0)
    stock_kg: float | None = Field(default=None, ge=0)


class LabVerifyIn(BaseModel):
    """PATCH /admin/products/{id}/verify-lab."""

    verified: bool


# --------------------------------------------------------------------------- #
# 12 — batch passport (public)
# --------------------------------------------------------------------------- #


class PassportOriginOut(BaseModel):
    category: str | None = None
    wilaya: str | None = None
    month: str | None = Field(default=None, examples=["2026-11"])


class PassportCollectionOut(BaseModel):
    quantity_kg: float
    supplier: str = Field(description="Masked: the passport carries no personal data")


class PassportStepOut(BaseModel):
    step: str
    date: dt.date | None = None


class PassportTransformationOut(BaseModel):
    company: str | None = None
    process: str
    steps: list[PassportStepOut] = Field(default_factory=list)


class PassportQualityOut(BaseModel):
    composition: CompositionOut
    lab: LabStatusOut


class PassportDestinationOut(BaseModel):
    wilaya: str | None = None
    date: dt.date | None = None


class PassportOut(BaseModel):
    """GET /passport/{slug} — the five stages of SRS section 12, in order."""

    batch_code: str
    product: str
    product_class: ProductClass = Field(serialization_alias="class")
    origin: list[PassportOriginOut] = Field(default_factory=list)
    collection: list[PassportCollectionOut] = Field(default_factory=list)
    transformation: PassportTransformationOut
    quality: PassportQualityOut
    destination: PassportDestinationOut | None = None
    notes: list[str] = Field(default_factory=list)

    model_config = ConfigDict(populate_by_name=True)


# --------------------------------------------------------------------------- #
# 10.7 — soil and advisor
# --------------------------------------------------------------------------- #


class SoilIn(BaseModel):
    """PUT /soil. Every measurement is optional (RF-A1 allows "unknown")."""

    wilaya: str | None = Field(default=None, max_length=80)
    ph: float | None = Field(default=None, ge=0, le=14)
    ec_ds_m: float | None = Field(default=None, ge=0, description="Salinity, in dS/m")
    organic_matter_pct: float | None = Field(default=None, ge=0, le=100)
    texture: str | None = Field(default=None, max_length=48)
    from_lab_test: bool = False


class SoilOut(BaseModel):
    wilaya: str | None = None
    ph: float | None = None
    ec_ds_m: float | None = None
    organic_matter_pct: float | None = None
    texture: str | None = None
    from_lab_test: bool
    updated_at: dt.datetime


class AdviseIn(BaseModel):
    """POST /ai/advise-fertilizer."""

    crop_code: str = Field(min_length=2, max_length=48, examples=["olive"])
    wilaya: str | None = Field(default=None, max_length=80)
    stage: Literal["planting", "vegetative", "flowering", "fruiting", "post_harvest"] | None = None
    irrigation: Literal["drip", "sprinkler", "flood", "rainfed"] | None = None
    soil: SoilIn | None = Field(default=None, description="Omit to use the saved soil profile")


class AdviceOut(BaseModel):
    """One ranked product (SRS 10.10). No application dose, ever (IA-4)."""

    product_id: int
    score: float
    role: ProductClass
    name: str
    price_per_kg_dzd: float
    wilaya: str | None = None
    lab_verified: bool
    reasons_for: list[str] = Field(default_factory=list)
    reasons_against: list[str] = Field(default_factory=list)
    flags: list[str] = Field(default_factory=list)
    explanation: str
    #: RF-T5: every AI result carries its "suggestion to verify" warning.
    disclaimer: str


# --------------------------------------------------------------------------- #
# 10.7 — orders
# --------------------------------------------------------------------------- #


class OrderCreateIn(BaseModel):
    """POST /orders. The total is always recomputed server-side (rule 13.8)."""

    product_id: int
    quantity_kg: float = Field(gt=0)


class OrderStatusIn(BaseModel):
    """PATCH /orders/{id}/status (company)."""

    status: OrderStatus


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    product_name: str | None = None
    batch_code: str | None = None
    quantity_kg: float
    price_per_kg_dzd: float
    total_dzd: float
    status: OrderStatus
    created_at: dt.datetime
    confirmed_at: dt.datetime | None = None
    delivered_at: dt.datetime | None = None
    cancelled_at: dt.datetime | None = None


# --------------------------------------------------------------------------- #
# 10.8 — impact
# --------------------------------------------------------------------------- #


class TransportImpactOut(BaseModel):
    distance_km: float | None = None
    co2e_kg: float | None = None
    factor_source: str = Field(
        description="The factor's source, or 'a fournir' while it is unsourced"
    )


class SubstitutionOut(BaseModel):
    """Only computed when the composition is verified (SRS 14)."""

    n_kg: float | None = None
    p_kg: float | None = None
    k_kg: float | None = None
    basis: str | None = None


class ImpactReportOut(BaseModel):
    """GET /impact/offers/{offer_id} (SRS 10.10)."""

    offer_id: int
    batch_code: str | None = None
    waste_valorised_kg: float
    waste_diverted_kg: float
    disposal_method_declared: str | None = None
    transport: TransportImpactOut
    fertilizer_substitution: SubstitutionOut | None = None
    notes: list[str] = Field(default_factory=list)


class ImpactSummaryOut(BaseModel):
    """GET /impact/me — cumulative indicators."""

    from_date: dt.date | None = Field(default=None, serialization_alias="from")
    to_date: dt.date | None = Field(default=None, serialization_alias="to")
    transactions: int
    waste_valorised_kg: float
    waste_diverted_kg: float
    transport_co2e_kg: float
    notes: list[str] = Field(default_factory=list)

    model_config = ConfigDict(populate_by_name=True)


class NationalImpactRowOut(BaseModel):
    wilaya: str | None = None
    category: str | None = None
    waste_valorised_kg: float
    waste_diverted_kg: float
    contributors: int


class NationalImpactOut(BaseModel):
    """GET /impact/national — aggregated and anonymised (rule 13.12)."""

    from_date: dt.date | None = Field(default=None, serialization_alias="from")
    to_date: dt.date | None = Field(default=None, serialization_alias="to")
    items: list[NationalImpactRowOut] = Field(default_factory=list)
    hidden_wilayas: int = Field(
        default=0, description="Wilayas withheld for having fewer than 3 contributors"
    )
    notes: list[str] = Field(default_factory=list)

    model_config = ConfigDict(populate_by_name=True)
