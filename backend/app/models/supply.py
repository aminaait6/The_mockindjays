"""Supply-side models: agricultural waste from the field to the factory gate.

Owned by the "supply" work stream (SRS v2.0 sections 10.3, 10.5, 11). Keep
every waste-side table in this file so the two feature branches never edit the
same module.

Units (SRS 10.1): quantities in kg, prices in DZD per kg, distances in km.

Table names are a contract with the market side: `app/models/market.py` points
`batch_inputs.listing_id` at `waste_listings.id` and `impact_records.offer_id`
at `purchase_offers.id`, and `app/routers/batches.py` reads
`purchase_offers.listing_id`, `.status` and `.company_user_id` to enforce
business rule 4.
"""

from __future__ import annotations

import datetime as dt
import uuid

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum as SAEnum,
    Float,
    ForeignKey,
    Integer,
    SmallInteger,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import CollectionStatus, DisposalMethod, ListingStatus, OfferStatus
from app.db.base import Base
from app.models.core import User, Wilaya  # noqa: F401  (resolves the relationships below)

__all__ = ["PurchaseOffer", "WasteListing"]


class WasteListing(Base):
    """A waste offer published by a supplier farmer (RF-F1, SRS 10.3).

    `ai_result` keeps the photo pre-classification exactly as IA-1 returned it
    (SRS 10.11), including its confidence and disclaimer: the farmer's chosen
    `category_id` is authoritative, and `needs_verification` records that the
    photo alone was not conclusive.

    `disposal_method` is declarative (business rule 13.14): it says what would
    have happened to this waste, and the impact engine never verifies it.
    """

    __tablename__ = "waste_listings"
    __table_args__ = (
        CheckConstraint("quantity_kg > 0", name="ck_waste_listings_quantity_positive"),
        CheckConstraint("price_per_kg_dzd >= 0", name="ck_waste_listings_price_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    supplier_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    category_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("waste_categories.id"), nullable=False, index=True
    )
    quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    price_per_kg_dzd: Mapped[float] = mapped_column(Float, nullable=False)
    wilaya_id: Mapped[int | None] = mapped_column(
        SmallInteger, ForeignKey("wilayas.id"), nullable=True, index=True
    )
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    available_from: Mapped[dt.date | None] = mapped_column(Date, nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    disposal_method: Mapped[DisposalMethod] = mapped_column(
        SAEnum(DisposalMethod, name="disposal_method", native_enum=False, validate_strings=True),
        default=DisposalMethod.unknown,
        nullable=False,
    )
    status: Mapped[ListingStatus] = mapped_column(
        SAEnum(ListingStatus, name="listing_status", native_enum=False, validate_strings=True),
        default=ListingStatus.open,
        nullable=False,
        index=True,
    )
    image_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    #: The IA-1 result as returned (SRS 10.11), or null when no photo was sent.
    ai_result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    #: Visible contamination: blocks a batch calculation (business rule 13.6).
    contamination_visible: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    #: The photo was not conclusive; the UI shows "to verify" (RF-T5).
    needs_verification: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    #: Demo data is flagged, never mixed with real listings (SRS 8).
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    supplier: Mapped[User] = relationship(lazy="joined")
    wilaya: Mapped[Wilaya | None] = relationship(lazy="joined")
    offers: Mapped[list[PurchaseOffer]] = relationship(
        back_populates="listing", cascade="all, delete-orphan", order_by="PurchaseOffer.id"
    )

    @property
    def total_dzd(self) -> float:
        """Asking price for the whole lot, recomputed, never stored."""
        return round(self.quantity_kg * self.price_per_kg_dzd, 2)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<WasteListing {self.id} {self.quantity_kg}kg ({self.status})>"


class PurchaseOffer(Base):
    """A company's purchase offer on a listing (RF-E4, SRS 10.5).

    `status` follows the offer itself (pending, accepted, rejected, withdrawn)
    and `collection_status` follows the transport, which is simulated by a
    status only (SRS 3): pending, scheduled, collected, never backwards
    (business rule 13.3).

    `total_dzd` is computed server-side from the offered price and the
    listing's quantity; the client never supplies it.
    """

    __tablename__ = "purchase_offers"
    __table_args__ = (
        CheckConstraint("price_per_kg_dzd >= 0", name="ck_purchase_offers_price_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    listing_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("waste_listings.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    company_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    price_per_kg_dzd: Mapped[float] = mapped_column(Float, nullable=False)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[OfferStatus] = mapped_column(
        SAEnum(OfferStatus, name="offer_status", native_enum=False, validate_strings=True),
        default=OfferStatus.pending,
        nullable=False,
        index=True,
    )
    collection_status: Mapped[CollectionStatus] = mapped_column(
        SAEnum(
            CollectionStatus,
            name="collection_status",
            native_enum=False,
            validate_strings=True,
        ),
        default=CollectionStatus.pending,
        nullable=False,
        index=True,
    )
    total_dzd: Mapped[float] = mapped_column(Float, nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    accepted_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    collected_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    listing: Mapped[WasteListing] = relationship(back_populates="offers", lazy="joined")
    company: Mapped[User] = relationship(lazy="joined")

    @property
    def is_active(self) -> bool:
        """An offer still in play: business rule 13.1 allows only one per listing."""
        return self.status in (OfferStatus.pending, OfferStatus.accepted)

    def __repr__(self) -> str:  # pragma: no cover
        return f"<PurchaseOffer {self.id} listing={self.listing_id} ({self.status})>"
