"""Production batch endpoints — SRS v2.0 section 10.6 (`/batches`).

The planner (`POST /batches/plan`) saves nothing: it is the deterministic
engine of app/ai/planner.py fed with the reference values of
`waste_categories` and the target ranges of `process_targets`.

Business rules enforced here: 13.4 (a batch may only use listings the company
bought, or material marked as manually entered), 13.5 (forward-only status),
13.6 (unknown or contaminated material blocks the calculation).
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.ai import planner
from app.core.deps import RequestLang, require_role
from app.core.enums import BATCH_TRANSITIONS, BatchStatus, UserRole
from app.core.errors import ApiError, ErrorCode
from app.core.i18n import DEFAULT_LANG, Lang, t, translate_stored
from app.core.pagination import Page, PageParams, paginate
from app.core.enums import OfferStatus
from app.db.session import get_db
from app.models.core import User, WasteCategory
from app.models.market import BatchInput, BatchRecord, ProcessTarget, ProductionBatch
from app.models.supply import PurchaseOffer, WasteListing
from app.schemas.market import (
    BatchCreateIn,
    BatchDetailOut,
    BatchOut,
    BatchPlanIn,
    BatchPlanOut,
    BatchRecordIn,
    BatchRecordOut,
    BatchStatusIn,
    TargetsIn,
)

router = APIRouter(prefix="/batches", tags=["batches"])

#: Machine codes specific to batches.
CODE_INVALID_TRANSITION = "INVALID_BATCH_TRANSITION"
CODE_LISTING_NOT_PURCHASED = "LISTING_NOT_PURCHASED"


# --------------------------------------------------------------------------- #
# Reference data -> planner inputs
# --------------------------------------------------------------------------- #
def _material_ref(category: WasteCategory) -> planner.MaterialRef:
    return planner.MaterialRef(
        code=category.code,
        name=category.name_fr,
        cn_min=category.typical_cn_min,
        cn_max=category.typical_cn_max,
        moisture_pct=category.typical_moisture_pct,
        verified=category.verified,
    )


def _load_categories(db: Session, category_ids: list[int]) -> dict[int, WasteCategory]:
    """Fetch every category of the request, or 422 naming the missing ids."""
    rows = list(
        db.execute(select(WasteCategory).where(WasteCategory.id.in_(set(category_ids)))).scalars()
    )
    found = {category.id: category for category in rows}
    missing = sorted({cid for cid in category_ids if cid not in found})
    if missing:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Identifiant(s) de catégorie de déchet inconnu(s) : "
            + ", ".join(str(cid) for cid in missing)
            + ". Voir GET /categories.",
            code=ErrorCode.UNKNOWN_CATEGORY,
            en="Unknown waste category id(s): "
            + ", ".join(str(cid) for cid in missing)
            + ". See GET /categories.",
        )
    return found


def _load_targets(
    db: Session, process_type: str, override: TargetsIn | None
) -> planner.Targets | None:
    """Target ranges of a process: the seeded row, optionally overridden.

    An override comes from the company, so it is never presented as sourced
    reference data: `verified` stays False and the source says so.
    """
    row = db.execute(
        select(ProcessTarget).where(ProcessTarget.process_type == process_type)
    ).scalar_one_or_none()

    if override is not None and any(
        value is not None for value in override.model_dump().values()
    ):
        base = row
        return planner.Targets(
            process_type=process_type,
            cn_min=override.cn_min if override.cn_min is not None else (base.cn_min if base else None),
            cn_max=override.cn_max if override.cn_max is not None else (base.cn_max if base else None),
            moisture_min_pct=(
                override.moisture_min_pct
                if override.moisture_min_pct is not None
                else (base.moisture_min_pct if base else None)
            ),
            moisture_max_pct=(
                override.moisture_max_pct
                if override.moisture_max_pct is not None
                else (base.moisture_max_pct if base else None)
            ),
            source="Target range entered by the company (not sourced reference data)",
            verified=False,
        )

    if row is None:
        return None
    return planner.Targets(
        process_type=row.process_type,
        cn_min=row.cn_min,
        cn_max=row.cn_max,
        moisture_min_pct=row.moisture_min_pct,
        moisture_max_pct=row.moisture_max_pct,
        source=row.source,
        verified=row.verified,
    )


def _additives(db: Session) -> list[planner.MaterialRef]:
    """Every seeded category, as candidates for an indicative suggestion."""
    rows = list(db.execute(select(WasteCategory).order_by(WasteCategory.code)).scalars())
    return [_material_ref(category) for category in rows]


# --------------------------------------------------------------------------- #
# Business rule 13.4 — a listing may only be used once bought
# --------------------------------------------------------------------------- #
def _assert_listing_purchased(db: Session, listing_id: int, company_user_id) -> WasteListing:
    """Refuse a listing this company has no accepted offer on (rule 13.4).

    Material not bought through the platform goes in as a manual input instead
    (`listing_id` omitted), which rule 13.4 explicitly allows.

    Returns:
        The purchased listing, so the caller can copy its origin.
    """
    listing = db.get(WasteListing, listing_id)
    if listing is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND,
            f"Annonce {listing_id} introuvable",
            code=ErrorCode.NOT_FOUND,
            en=f"Listing {listing_id} not found",
        )

    accepted = db.execute(
        select(PurchaseOffer.id).where(
            PurchaseOffer.listing_id == listing_id,
            PurchaseOffer.status == OfferStatus.accepted,
            PurchaseOffer.company_user_id == company_user_id,
        )
    ).first()
    if accepted is None:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"L'annonce {listing_id} n'a aucune offre acceptée de cette entreprise",
            code=CODE_LISTING_NOT_PURCHASED,
            en=f"Listing {listing_id} has no accepted offer from this company",
        )
    return listing


# --------------------------------------------------------------------------- #
# Batch code DZ-YYYY-NNN (SRS 12)
# --------------------------------------------------------------------------- #
def next_batch_code(db: Session, year: int | None = None) -> str:
    """Next readable batch code for the year, e.g. `DZ-2026-001`.

    Sequential per calendar year, zero-padded to three digits and widening
    past 999. The unique index on `batch_code` is the real guard: the caller
    retries on an integrity error.
    """
    year = year or dt.date.today().year
    prefix = f"DZ-{year}-"
    codes = db.execute(
        select(ProductionBatch.batch_code).where(ProductionBatch.batch_code.like(f"{prefix}%"))
    ).scalars()
    highest = 0
    for code in codes:
        suffix = code.rsplit("-", 1)[-1]
        if suffix.isdigit():
            highest = max(highest, int(suffix))
    return f"{prefix}{highest + 1:03d}"


# --------------------------------------------------------------------------- #
# Serialisation
# --------------------------------------------------------------------------- #
def _batch_out(batch: ProductionBatch, lang: Lang = DEFAULT_LANG) -> dict:
    """One batch as JSON.

    The warnings were computed in French when the batch was created and
    written to the row, so they are translated here rather than recomputed:
    the mix they describe is the one that was saved.
    """
    return {
        "id": batch.id,
        "batch_code": batch.batch_code,
        "process_type": batch.process_type,
        "status": batch.status,
        "cn": batch.cn,
        "moisture_pct": batch.moisture_pct,
        "warnings": [translate_stored(lang, line) for line in (batch.warnings or [])],
        "suggestions": batch.suggestions or [],
        "assumptions": batch.assumptions or [],
        "targets": batch.targets,
        "blocked": batch.blocked,
        "total_quantity_kg": round(sum(item.quantity_kg for item in batch.inputs), 2),
        "created_at": batch.created_at,
        "completed_at": batch.completed_at,
        "disclaimer": t(lang, "planner.disclaimer"),
    }


def _batch_detail_out(
    batch: ProductionBatch, db: Session, lang: Lang = DEFAULT_LANG
) -> BatchDetailOut:
    codes = dict(
        db.execute(
            select(WasteCategory.id, WasteCategory.code).where(
                WasteCategory.id.in_([item.category_id for item in batch.inputs] or [0])
            )
        ).all()
    )
    payload = _batch_out(batch, lang)
    payload["inputs"] = [
        {
            "id": item.id,
            "category_id": item.category_id,
            "category_code": codes.get(item.category_id),
            "listing_id": item.listing_id,
            "quantity_kg": item.quantity_kg,
            "moisture_pct": item.moisture_pct,
            "manual_entry": item.manual_entry,
            "contamination_visible": item.contamination_visible,
        }
        for item in batch.inputs
    ]
    payload["records"] = [
        {"id": record.id, "step": record.step, "notes": record.notes, "created_at": record.created_at}
        for record in batch.records
    ]
    return BatchDetailOut.model_validate(payload)


def _owned_batch(db: Session, batch_id: int, company: User) -> ProductionBatch:
    batch = db.get(ProductionBatch, batch_id)
    if batch is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Lot introuvable", code=ErrorCode.NOT_FOUND,
            en="Batch not found",
        )
    if batch.company_user_id != company.id:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Ce lot appartient à une autre entreprise",
            code=ErrorCode.FORBIDDEN,
            en="This batch belongs to another company",
        )
    return batch


# --------------------------------------------------------------------------- #
# Endpoints
# --------------------------------------------------------------------------- #
@router.post("/plan", response_model=BatchPlanOut)
def plan_batch(
    payload: BatchPlanIn,
    company: User = Depends(require_role(UserRole.company)),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> BatchPlanOut:
    """Simulate a mix before creating a batch (RF-E6, IA-3). Nothing is saved."""
    categories = _load_categories(db, [item.category_id for item in payload.inputs])
    mix = [
        planner.MixInput(
            ref=_material_ref(categories[item.category_id]),
            quantity_kg=item.quantity_kg,
            moisture_pct=item.moisture_pct,
            contamination_visible=item.contamination_visible,
        )
        for item in payload.inputs
    ]
    result = planner.plan_mix(
        mix,
        targets=_load_targets(db, payload.process_type, payload.targets),
        additives=_additives(db),
        lang=lang,
    )
    return BatchPlanOut(
        cn=result.cn,
        moisture_pct=result.moisture_pct,
        warnings=result.warnings,
        suggestions=result.suggestions,
        assumptions=result.assumptions,
        blocked=result.blocked,
        targets=result.targets,
        disclaimer=t(lang, "planner.disclaimer"),
    )


@router.post("", response_model=BatchDetailOut, status_code=status.HTTP_201_CREATED)
def create_batch(
    payload: BatchCreateIn,
    company: User = Depends(require_role(UserRole.company)),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> BatchDetailOut:
    """Create a batch with its saved calculation and a generated batch code."""
    categories = _load_categories(db, [item.category_id for item in payload.inputs])

    purchased: dict[int, WasteListing] = {}
    for item in payload.inputs:
        if item.listing_id is not None:
            purchased[item.listing_id] = _assert_listing_purchased(
                db, item.listing_id, company.id
            )

    def contaminated(item) -> bool:
        """Rule 13.6: contamination seen on the listing's photo counts too."""
        listing = purchased.get(item.listing_id) if item.listing_id is not None else None
        return bool(
            item.contamination_visible or (listing is not None and listing.contamination_visible)
        )

    mix = [
        planner.MixInput(
            ref=_material_ref(categories[item.category_id]),
            quantity_kg=item.quantity_kg,
            moisture_pct=item.moisture_pct,
            contamination_visible=contaminated(item),
        )
        for item in payload.inputs
    ]
    result = planner.plan_mix(
        mix,
        targets=_load_targets(db, payload.process_type, None),
        additives=_additives(db),
    )

    batch = ProductionBatch(
        company_user_id=company.id,
        process_type=payload.process_type,
        status=BatchStatus.planned,
        cn=result.cn,
        moisture_pct=result.moisture_pct,
        warnings=result.warnings,
        suggestions=result.suggestions,
        assumptions=result.assumptions,
        targets=result.targets,
        blocked=result.blocked,
    )
    batch.inputs = [
        BatchInput(
            category_id=item.category_id,
            listing_id=item.listing_id,
            quantity_kg=item.quantity_kg,
            moisture_pct=item.moisture_pct,
            manual_entry=item.listing_id is None,
            contamination_visible=contaminated(item),
            # The origin travels with the material, so the passport's origin
            # stage can name a wilaya without reaching into the supply tables.
            origin_wilaya_id=(
                purchased[item.listing_id].wilaya_id if item.listing_id in purchased else None
            ),
        )
        for item in payload.inputs
    ]

    for attempt in range(4):
        batch.batch_code = next_batch_code(db)
        db.add(batch)
        try:
            db.commit()
            break
        except IntegrityError:
            db.rollback()
            if attempt == 3:
                raise ApiError(
                    status.HTTP_409_CONFLICT,
                    "Impossible d'attribuer un code de lot, veuillez réessayer",
                    code=ErrorCode.CONFLICT,
                    en="Could not assign a batch code, please try again",
                ) from None

    db.refresh(batch)

    # Business rule 13.11: the waste is now used in a batch. If its collection
    # is already `collected`, this is the second of the two events and the
    # impact report is built here; otherwise the collection endpoint builds it.
    for listing_id in purchased:
        _build_impact_for_listing(db, listing_id, company.id)

    return _batch_detail_out(batch, db, lang)


def _build_impact_for_listing(db: Session, listing_id: int, company_user_id) -> None:
    """Try to close the impact report of the offer that bought this listing.

    Imported where it is used: the supply stream owns the rule, and the import
    direction stays visible (batches -> offers, never the other way).
    """
    from app.routers.offers import build_impact_if_complete

    offer = db.execute(
        select(PurchaseOffer).where(
            PurchaseOffer.listing_id == listing_id,
            PurchaseOffer.company_user_id == company_user_id,
            PurchaseOffer.status == OfferStatus.accepted,
        )
    ).scalars().first()
    if offer is not None:
        build_impact_if_complete(db, offer)


@router.get("", response_model=Page[BatchOut])
def list_batches(
    params: PageParams = Depends(),
    lang: RequestLang = DEFAULT_LANG,
    batch_status: BatchStatus | None = Query(default=None, alias="status"),
    company: User = Depends(require_role(UserRole.company)),
    db: Session = Depends(get_db),
) -> Page:
    """The calling company's batches, most recent first."""
    stmt = select(ProductionBatch).where(ProductionBatch.company_user_id == company.id)
    if batch_status is not None:
        stmt = stmt.where(ProductionBatch.status == batch_status)
    page = paginate(db, stmt.order_by(ProductionBatch.id.desc()), params)
    page.items = [BatchOut.model_validate(_batch_out(batch, lang)) for batch in page.items]
    return page


@router.get("/{batch_id}", response_model=BatchDetailOut)
def get_batch(
    batch_id: int,
    company: User = Depends(require_role(UserRole.company)),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> BatchDetailOut:
    """One batch with its inputs and its transformation log."""
    return _batch_detail_out(_owned_batch(db, batch_id, company), db, lang)


@router.post(
    "/{batch_id}/records", response_model=BatchRecordOut, status_code=status.HTTP_201_CREATED
)
def add_record(
    batch_id: int,
    payload: BatchRecordIn,
    company: User = Depends(require_role(UserRole.company)),
    db: Session = Depends(get_db),
) -> BatchRecordOut:
    """Record a transformation step (RF-E7); it appears on the passport."""
    batch = _owned_batch(db, batch_id, company)
    record = BatchRecord(batch_id=batch.id, step=payload.step.strip(), notes=payload.notes)
    db.add(record)
    db.commit()
    db.refresh(record)
    return BatchRecordOut.model_validate(record)


@router.patch("/{batch_id}/status", response_model=BatchDetailOut)
def set_batch_status(
    batch_id: int,
    payload: BatchStatusIn,
    company: User = Depends(require_role(UserRole.company)),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> BatchDetailOut:
    """Advance a batch: planned -> in_progress -> completed, never backwards."""
    batch = _owned_batch(db, batch_id, company)
    allowed = BATCH_TRANSITIONS[batch.status]
    if payload.status not in allowed:
        allowed_text = ", ".join(sorted(s.value for s in allowed)) or "aucun (état final)"
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Un lot au statut '{batch.status.value}' ne peut passer qu'a : {allowed_text}",
            code=CODE_INVALID_TRANSITION,
            en=f"A batch with status '{batch.status.value}' can only move to: {allowed_text}",
        )

    batch.status = payload.status
    now = dt.datetime.now(dt.timezone.utc)
    if payload.status is BatchStatus.in_progress:
        batch.started_at = now
    elif payload.status is BatchStatus.completed:
        batch.completed_at = now
    db.commit()
    db.refresh(batch)
    return _batch_detail_out(batch, db, lang)
