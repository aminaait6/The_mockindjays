"""Purchase offer endpoints - SRS v2.0 section 10.5 (`/offers`).

Business rules enforced here:
    13.1  An offer is accepted only while its listing is `open`, and accepting
          is one transaction: the listing becomes `reserved` and every other
          pending offer on it becomes `rejected`.
    13.2  A company has at most one active offer (pending or accepted) per
          listing.
    13.3  Collection statuses move forward only: pending, scheduled, collected.
          At `collected` the listing becomes `collected`.
    13.11 An impact report exists only for a transaction whose collection is
          `collected` and whose waste is used in a batch. The two can happen in
          either order, so `build_impact_if_complete()` is called from both
          sides and is idempotent.

The request and response models live in this module for the same reason as in
`listings.py`: the supply stream owns no schema file yet.
"""

from __future__ import annotations

import datetime as dt
import math
import uuid

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.ai import impact as impact_engine
from app.ai.matcher import haversine_km
from app.core.deps import get_current_user
from app.core.enums import (
    COLLECTION_TRANSITIONS,
    CollectionStatus,
    ListingStatus,
    OfferStatus,
    UserRole,
)
from app.core.errors import ApiError, ErrorCode
from app.core.pagination import Page, PageParams
from app.db.session import get_db
from app.models.core import User, WasteCategory
from app.models.market import BatchInput, FertilizerProduct, ImpactRecord, ProductionBatch
from app.models.supply import PurchaseOffer, WasteListing
from app.routers.impact import build_impact_record

router = APIRouter(prefix="/offers", tags=["offers"])

CODE_LISTING_NOT_OPEN = "LISTING_NOT_OPEN"
CODE_OFFER_ALREADY_SENT = "OFFER_ALREADY_SENT"
CODE_INVALID_OFFER_TRANSITION = "INVALID_OFFER_TRANSITION"
CODE_INVALID_COLLECTION_TRANSITION = "INVALID_COLLECTION_TRANSITION"
CODE_OFFER_NOT_ACCEPTED = "OFFER_NOT_ACCEPTED"


# --------------------------------------------------------------------------- #
# Schemas
# --------------------------------------------------------------------------- #
class OfferListingOut(BaseModel):
    """The listing an offer is about, as both sides need to see it."""

    id: int
    category: str | None = None
    quantity_kg: float
    price_per_kg_dzd: float
    wilaya: str | None = None
    status: ListingStatus


class OfferOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    listing_id: int
    listing: OfferListingOut | None = None
    company_id: uuid.UUID
    company_name: str | None = None
    price_per_kg_dzd: float
    quantity_kg: float = Field(description="Quantity of the listing, in kg")
    total_dzd: float = Field(description="Computed server-side: quantity x offered price")
    message: str | None = None
    status: OfferStatus
    collection_status: CollectionStatus
    created_at: dt.datetime
    accepted_at: dt.datetime | None = None
    collected_at: dt.datetime | None = None
    impact_available: bool = Field(
        default=False, description="An impact report exists for this transaction (rule 13.11)"
    )


class OfferCreateIn(BaseModel):
    listing_id: int
    price_per_kg_dzd: float = Field(ge=0, description="Offered price in DZD per kg")
    message: str | None = Field(default=None, max_length=1000)


class CollectionIn(BaseModel):
    collection_status: CollectionStatus = Field(
        description="Forward only: pending, scheduled, collected (rule 13.3)"
    )


# --------------------------------------------------------------------------- #
# Serialisation
# --------------------------------------------------------------------------- #
def offer_out(db: Session, offer: PurchaseOffer) -> OfferOut:
    listing = offer.listing
    category = db.get(WasteCategory, listing.category_id) if listing else None
    has_impact = (
        db.execute(
            select(ImpactRecord.id).where(ImpactRecord.offer_id == offer.id)
        ).scalar_one_or_none()
        is not None
    )
    return OfferOut(
        id=offer.id,
        listing_id=offer.listing_id,
        listing=(
            OfferListingOut(
                id=listing.id,
                category=category.code if category else None,
                quantity_kg=listing.quantity_kg,
                price_per_kg_dzd=listing.price_per_kg_dzd,
                wilaya=listing.wilaya.name_fr if listing.wilaya else None,
                status=listing.status,
            )
            if listing
            else None
        ),
        company_id=offer.company_user_id,
        company_name=offer.company.full_name if offer.company else None,
        price_per_kg_dzd=offer.price_per_kg_dzd,
        quantity_kg=listing.quantity_kg if listing else 0.0,
        total_dzd=offer.total_dzd,
        message=offer.message,
        status=offer.status,
        collection_status=offer.collection_status,
        created_at=offer.created_at,
        accepted_at=offer.accepted_at,
        collected_at=offer.collected_at,
        impact_available=has_impact,
    )


def _offer_or_404(db: Session, offer_id: int) -> PurchaseOffer:
    offer = db.get(PurchaseOffer, offer_id)
    if offer is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Offre introuvable", code=ErrorCode.NOT_FOUND,
            en="Offer not found",
        )
    return offer


def _require_listing_owner(offer: PurchaseOffer, user: User) -> None:
    if offer.listing is None or offer.listing.supplier_user_id != user.id:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Seul l'agriculteur qui a publié l'annonce peut répondre à cette offre",
            code=ErrorCode.FORBIDDEN,
            en="Only the farmer who published the listing can answer this offer",
        )


def _require_author(offer: PurchaseOffer, user: User) -> None:
    if offer.company_user_id != user.id:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Cette offre a été envoyée par une autre entreprise",
            code=ErrorCode.FORBIDDEN,
            en="This offer was sent by another company",
        )


# --------------------------------------------------------------------------- #
# Business rule 13.11: build the impact report when both sides are ready
# --------------------------------------------------------------------------- #
def build_impact_if_complete(
    db: Session, offer: PurchaseOffer, *, recompute: bool = False
) -> ImpactRecord | None:
    """Create the impact report of a transaction, if it is now complete.

    Rule 13.11 needs two facts that arrive in either order: the collection is
    `collected` (supply side, `PATCH /offers/{id}/collection`) and the waste is
    used in a batch (market side, `POST /batches`). Both callers run this
    function, and whichever comes second builds the report.

    Idempotent: `impact_records.offer_id` is unique, and an existing report is
    returned untouched, so a stored report does not change under its reader.

    Args:
        recompute: Rebuild an existing report from the current facts. Set when
            something the report depends on has just changed - a laboratory
            verification fills in the fertilizer substitution, which SRS 14
            only allows once the composition is verified.

    Returns:
        The report, or None while the transaction is not complete.
    """
    if offer.status is not OfferStatus.accepted:
        return None
    if offer.collection_status is not CollectionStatus.collected:
        return None

    existing = db.execute(
        select(ImpactRecord).where(ImpactRecord.offer_id == offer.id)
    ).scalar_one_or_none()
    if existing is not None and not recompute:
        return existing

    row = db.execute(
        select(BatchInput, ProductionBatch)
        .join(ProductionBatch, ProductionBatch.id == BatchInput.batch_id)
        .where(BatchInput.listing_id == offer.listing_id)
        .order_by(BatchInput.id)
    ).first()
    if row is None:
        return None
    batch_input, batch = row

    listing = offer.listing
    distance = haversine_km(listing.lat, listing.lng, offer.company.lat, offer.company.lng)
    category = db.get(WasteCategory, listing.category_id)

    product = db.execute(
        select(FertilizerProduct)
        .where(
            FertilizerProduct.batch_id == batch.id,
            FertilizerProduct.lab_verified.is_(True),
        )
        .order_by(FertilizerProduct.id)
    ).scalars().first()

    product_mass_kg = None
    if product is not None:
        # Share of this lot in the batch, applied to the published quantity.
        total_input_kg = sum(item.quantity_kg for item in batch.inputs) or batch_input.quantity_kg
        share = batch_input.quantity_kg / total_input_kg if total_input_kg else 0.0
        # `stock_kg` is what is still published: the report says so in its basis.
        product_mass_kg = round(product.stock_kg * share, 2)

    facts = impact_engine.TransactionFacts(
        offer_id=offer.id,
        quantity_kg=batch_input.quantity_kg,
        disposal_method=listing.disposal_method,
        distance_km=None if math.isinf(distance) else distance,
        batch_code=batch.batch_code,
        product_mass_kg=product_mass_kg,
        composition_verified=product is not None,
        n_pct=product.n_pct if product else None,
        p_pct=product.p_pct if product else None,
        k_pct=product.k_pct if product else None,
    )
    return build_impact_record(
        db,
        facts,
        batch_id=batch.id,
        supplier_user_id=listing.supplier_user_id,
        company_user_id=offer.company_user_id,
        wilaya_id=listing.wilaya_id,
        category_code=category.code if category else None,
    )


def recompute_impacts_for_batch(db: Session, batch_id: int) -> list[ImpactRecord]:
    """Rebuild the impact reports of every transaction feeding a batch.

    Called when a fact the reports depend on changes after they were written -
    today, an admin verifying a laboratory report, which is what lets SRS 14
    show a fertilizer substitution at all.

    Returns:
        The reports that were rebuilt; transactions that are not complete are
        left alone.
    """
    offers = db.execute(
        select(PurchaseOffer)
        .join(BatchInput, BatchInput.listing_id == PurchaseOffer.listing_id)
        .where(
            BatchInput.batch_id == batch_id,
            PurchaseOffer.status == OfferStatus.accepted,
        )
        .order_by(PurchaseOffer.id)
    ).scalars().unique()

    rebuilt = []
    for offer in offers:
        record = build_impact_if_complete(db, offer, recompute=True)
        if record is not None:
            rebuilt.append(record)
    return rebuilt


# --------------------------------------------------------------------------- #
# POST /offers
# --------------------------------------------------------------------------- #
@router.post("", response_model=OfferOut, status_code=status.HTTP_201_CREATED)
def create_offer(
    payload: OfferCreateIn,
    company: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OfferOut:
    """Send a purchase offer on an open listing (RF-E4).

    `total_dzd` is computed from the listing's quantity and the offered price;
    the client never sends a total (SRS 10.1).
    """
    if company.role is not UserRole.company:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Seule une entreprise peut envoyer une offre d'achat",
            code=ErrorCode.ROLE_NOT_ALLOWED,
            en="Only a company can send a purchase offer",
        )

    listing = db.get(WasteListing, payload.listing_id)
    if listing is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Annonce introuvable", code=ErrorCode.NOT_FOUND,
            en="Listing not found",
        )
    if listing.status is not ListingStatus.open:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Cette annonce est '{listing.status.value}' et n'accepte plus d'offres",
            code=CODE_LISTING_NOT_OPEN,
            en=f"This listing is '{listing.status.value}' and no longer takes offers",
        )
    if listing.supplier_user_id == company.id:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "Vous ne pouvez pas faire une offre sur votre propre annonce",
            code=ErrorCode.CONFLICT,
            en="You cannot make an offer on your own listing",
        )

    active = db.execute(
        select(PurchaseOffer.id).where(
            PurchaseOffer.listing_id == listing.id,
            PurchaseOffer.company_user_id == company.id,
            PurchaseOffer.status.in_((OfferStatus.pending, OfferStatus.accepted)),
        )
    ).scalar_one_or_none()
    if active is not None:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Vous avez déjà une offre active sur cette annonce (offre {active}). "
            "Retirez-la avant d'en envoyer une autre.",
            code=CODE_OFFER_ALREADY_SENT,
            en=f"You already have an active offer on this listing (offer {active}). "
               "Withdraw it before sending another.",
        )

    offer = PurchaseOffer(
        listing_id=listing.id,
        company_user_id=company.id,
        price_per_kg_dzd=payload.price_per_kg_dzd,
        message=payload.message.strip() if payload.message else None,
        status=OfferStatus.pending,
        collection_status=CollectionStatus.pending,
        total_dzd=round(listing.quantity_kg * payload.price_per_kg_dzd, 2),
    )
    db.add(offer)
    db.commit()
    db.refresh(offer)
    return offer_out(db, offer)


@router.get("/mine", response_model=Page[OfferOut])
def my_offers(
    params: PageParams = Depends(),
    offer_status: OfferStatus | None = Query(default=None, alias="status"),
    listing_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Page:
    """Offers sent (company) or received (farmer), newest first.

    An admin sees every offer, for support (SRS 10.9).
    """
    stmt = select(PurchaseOffer)
    if current_user.role is UserRole.company:
        stmt = stmt.where(PurchaseOffer.company_user_id == current_user.id)
    elif current_user.role is UserRole.farmer:
        stmt = stmt.join(WasteListing, WasteListing.id == PurchaseOffer.listing_id).where(
            WasteListing.supplier_user_id == current_user.id
        )
    elif current_user.role is not UserRole.admin:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Seuls un agriculteur, une entreprise ou un administrateur ont des offres",
            code=ErrorCode.ROLE_NOT_ALLOWED,
            en="Only a farmer, a company or an administrator has offers",
        )
    if offer_status is not None:
        stmt = stmt.where(PurchaseOffer.status == offer_status)
    if listing_id is not None:
        stmt = stmt.where(PurchaseOffer.listing_id == listing_id)

    rows = list(db.execute(stmt.order_by(PurchaseOffer.id.desc())).scalars().unique())
    window = rows[params.offset : params.offset + params.limit]
    return Page(
        items=[offer_out(db, offer) for offer in window],
        total=len(rows),
        page=params.page,
        page_size=params.page_size,
    )


@router.patch("/{offer_id}/accept", response_model=OfferOut)
def accept_offer(
    offer_id: int,
    supplier: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OfferOut:
    """Accept an offer (RF-F4), in one transaction (business rule 13.1).

    The listing goes from `open` to `reserved` with a guarded update: if
    another request got there first, no row is touched and the answer is 409,
    so two companies can never both be told yes.
    """
    offer = _offer_or_404(db, offer_id)
    _require_listing_owner(offer, supplier)
    if offer.status is not OfferStatus.pending:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Cette offre est '{offer.status.value}' et ne peut plus être acceptée",
            code=CODE_INVALID_OFFER_TRANSITION,
            en=f"This offer is '{offer.status.value}' and can no longer be accepted",
        )

    reserved = db.execute(
        update(WasteListing)
        .where(WasteListing.id == offer.listing_id, WasteListing.status == ListingStatus.open)
        .values(status=ListingStatus.reserved)
    )
    if reserved.rowcount != 1:
        db.rollback()
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "Cette annonce n'est plus ouverte : une autre offre a été acceptée avant",
            code=CODE_LISTING_NOT_OPEN,
            en="This listing is no longer open: another offer was accepted first",
        )

    db.execute(
        update(PurchaseOffer)
        .where(
            PurchaseOffer.listing_id == offer.listing_id,
            PurchaseOffer.id != offer.id,
            PurchaseOffer.status == OfferStatus.pending,
        )
        .values(status=OfferStatus.rejected)
    )
    offer.status = OfferStatus.accepted
    offer.accepted_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(offer)
    return offer_out(db, offer)


@router.patch("/{offer_id}/reject", response_model=OfferOut)
def reject_offer(
    offer_id: int,
    supplier: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OfferOut:
    """Refuse an offer (RF-F4). Only a pending offer can be refused."""
    offer = _offer_or_404(db, offer_id)
    _require_listing_owner(offer, supplier)
    if offer.status is not OfferStatus.pending:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Cette offre est '{offer.status.value}' et ne peut plus être refusée",
            code=CODE_INVALID_OFFER_TRANSITION,
            en=f"This offer is '{offer.status.value}' and can no longer be rejected",
        )
    offer.status = OfferStatus.rejected
    db.commit()
    db.refresh(offer)
    return offer_out(db, offer)


@router.patch("/{offer_id}/withdraw", response_model=OfferOut)
def withdraw_offer(
    offer_id: int,
    company: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OfferOut:
    """Withdraw an own offer, as long as it has not been accepted."""
    offer = _offer_or_404(db, offer_id)
    _require_author(offer, company)
    if offer.status is not OfferStatus.pending:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Cette offre est '{offer.status.value}' et ne peut plus être retirée",
            code=CODE_INVALID_OFFER_TRANSITION,
            en=f"This offer is '{offer.status.value}' and can no longer be withdrawn",
        )
    offer.status = OfferStatus.withdrawn
    db.commit()
    db.refresh(offer)
    return offer_out(db, offer)


@router.patch("/{offer_id}/collection", response_model=OfferOut)
def update_collection(
    offer_id: int,
    payload: CollectionIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OfferOut:
    """Follow the collection (RF-E6, RF-F6). Forward only (rule 13.3).

    Transport is simulated by this status only (SRS 3). At `collected` the
    listing becomes `collected`, and the impact report is built if the waste is
    already used in a batch (rule 13.11).
    """
    offer = _offer_or_404(db, offer_id)
    is_actor = offer.company_user_id == current_user.id or (
        offer.listing is not None and offer.listing.supplier_user_id == current_user.id
    )
    if not (is_actor or current_user.role is UserRole.admin):
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Seuls l'agriculteur et l'entreprise concernés suivent cette collecte",
            code=ErrorCode.FORBIDDEN,
            en="Only the farmer and the company involved track this collection",
        )
    if offer.status is not OfferStatus.accepted:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "Une collecte n'existe que pour une offre acceptée",
            code=CODE_OFFER_NOT_ACCEPTED,
            en="A collection only exists for an accepted offer",
        )

    target = payload.collection_status
    if target is not offer.collection_status:
        allowed = COLLECTION_TRANSITIONS[offer.collection_status]
        if target not in allowed:
            allowed_text = ", ".join(sorted(item.value for item in allowed)) or "aucun"
            raise ApiError(
                status.HTTP_409_CONFLICT,
                f"Une collecte ne peut pas passer de '{offer.collection_status.value}' a "
                f"'{target.value}'. Autorise : {allowed_text}.",
                code=CODE_INVALID_COLLECTION_TRANSITION,
                en=f"A collection cannot move from '{offer.collection_status.value}' to "
                   f"'{target.value}'. Allowed: {allowed_text}.",
            )
        offer.collection_status = target
        if target is CollectionStatus.collected:
            offer.collected_at = dt.datetime.now(dt.timezone.utc)
            if offer.listing is not None:
                offer.listing.status = ListingStatus.collected
        db.commit()
        db.refresh(offer)

    if offer.collection_status is CollectionStatus.collected:
        build_impact_if_complete(db, offer)
        db.refresh(offer)

    return offer_out(db, offer)
