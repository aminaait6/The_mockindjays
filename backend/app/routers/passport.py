"""Batch passport — SRS v2.0 sections 10.6 and 12 (`/passport/{slug}`).

Public on purpose: the slug is printed under the QR code and must open
without an account (CA-10, CA-13). It therefore carries **no personal data**:
the supplier is masked, the buyer appears only as a wilaya and a date, and the
only name shown is the processing company's business name.

The five stages are returned in the order section 12 fixes: origin,
collection, transformation, quality verification, destination.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import OrderStatus
from app.core.errors import ApiError, ErrorCode
from app.db.session import get_db
from app.models.core import WasteCategory
from app.models.market import FertilizerOrder, FertilizerProduct
from app.schemas.market import (
    PassportCollectionOut,
    PassportDestinationOut,
    PassportOriginOut,
    PassportOut,
    PassportQualityOut,
    PassportStepOut,
    PassportTransformationOut,
)

router = APIRouter(prefix="/passport", tags=["passport"])

#: What the supplier field shows: a name is never published (SRS 12.2).
MASKED_SUPPLIER = "masked"

NOTE_MASKED = (
    "Les noms des fournisseurs sont masqués : cette page ne porte aucune donnée personnelle."
)
NOTE_LAB_UNVERIFIED = (
    "PV de laboratoire non vérifié : la composition est déclarée par l'entreprise."
)
NOTE_ORIGIN_UNKNOWN = (
    "Wilaya d'origine indisponible pour une matière saisie manuellement par l'entreprise."
)


@router.get("/{slug}", response_model=PassportOut)
def get_passport(slug: str, db: Session = Depends(get_db)) -> PassportOut:
    """Public passport of the batch behind a product (QR code target)."""
    product = db.execute(
        select(FertilizerProduct).where(FertilizerProduct.passport_slug == slug)
    ).scalar_one_or_none()
    if product is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Passeport inconnu", code=ErrorCode.NOT_FOUND,
            en="Unknown passport",
        )

    batch = product.batch
    notes = [NOTE_MASKED]

    category_codes = dict(
        db.execute(
            select(WasteCategory.id, WasteCategory.code).where(
                WasteCategory.id.in_([item.category_id for item in batch.inputs] or [0])
            )
        ).all()
    )

    # --- 1. Origin: category, wilaya, month ---
    month = batch.created_at.strftime("%Y-%m") if batch.created_at else None
    origin: list[PassportOriginOut] = []
    wilaya_names = _wilaya_names(db, batch)
    for item in batch.inputs:
        origin.append(
            PassportOriginOut(
                category=category_codes.get(item.category_id),
                wilaya=wilaya_names.get(item.origin_wilaya_id),
                month=month,
            )
        )
    if any(item.origin_wilaya_id is None for item in batch.inputs):
        notes.append(NOTE_ORIGIN_UNKNOWN)

    # --- 2. Collection: quantity received, supplier masked ---
    collection = [
        PassportCollectionOut(quantity_kg=item.quantity_kg, supplier=MASKED_SUPPLIER)
        for item in batch.inputs
    ]

    # --- 3. Transformation: company, process, recorded steps ---
    company_user = product.company_user
    company_name = (
        company_user.company.name
        if company_user is not None and company_user.company is not None
        else None
    )
    transformation = PassportTransformationOut(
        company=company_name,
        process=batch.process_type,
        steps=[
            PassportStepOut(
                step=record.step,
                date=record.created_at.date() if record.created_at else None,
            )
            for record in batch.records
        ],
    )

    # --- 4. Quality verification: laboratory values and status ---
    quality = PassportQualityOut(
        composition={
            "n_pct": product.n_pct,
            "p_pct": product.p_pct,
            "k_pct": product.k_pct,
            "organic_matter_pct": product.organic_matter_pct,
            "ph": product.ph,
            "ec_ds_m": product.ec_ds_m,
        },
        lab={
            "name": product.lab_name,
            "verified": product.lab_verified,
            "verified_at": product.lab_verified_at,
        },
    )
    if not product.lab_verified:
        notes.append(NOTE_LAB_UNVERIFIED)

    # --- 5. Destination: buyer's wilaya and date, no personal data ---
    destination = _destination(db, product.id)

    return PassportOut(
        batch_code=product.batch_code,
        product=product.name,
        product_class=product.product_class,
        origin=origin,
        collection=collection,
        transformation=transformation,
        quality=quality,
        destination=destination,
        notes=notes,
    )


def _wilaya_names(db: Session, batch) -> dict[int | None, str]:
    """Wilaya names of the batch inputs' origins, when known."""
    from app.models.core import Wilaya

    ids = {item.origin_wilaya_id for item in batch.inputs if item.origin_wilaya_id is not None}
    if not ids:
        return {}
    rows = db.execute(select(Wilaya.id, Wilaya.name_fr).where(Wilaya.id.in_(ids))).all()
    return {row[0]: row[1] for row in rows}


def _destination(db: Session, product_id: int) -> PassportDestinationOut | None:
    """Wilaya and date of the latest order actually honoured for this product.

    Only a confirmed or delivered order is a destination; a placed order might
    never be. No buyer name, no address: a wilaya and a date (SRS 12.5).
    """
    order = db.execute(
        select(FertilizerOrder)
        .where(
            FertilizerOrder.product_id == product_id,
            FertilizerOrder.status.in_([OrderStatus.confirmed, OrderStatus.delivered]),
        )
        .order_by(FertilizerOrder.id.desc())
        .limit(1)
    ).scalar_one_or_none()
    if order is None:
        return None

    buyer = order.buyer
    moment = order.delivered_at or order.confirmed_at or order.created_at
    return PassportDestinationOut(
        wilaya=buyer.wilaya.name_fr if buyer is not None and buyer.wilaya is not None else None,
        date=moment.date() if moment else None,
    )
