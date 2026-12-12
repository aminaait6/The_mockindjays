"""Impact endpoints — SRS v2.0 sections 10.8 and 14 (`/impact`).

Reports are read from `impact_records`: one row per completed transaction,
stored with the assumptions and factor version it was computed from, so a
later factor change never rewrites a report a farmer already saw.

Writing a record needs the offer, its collection status and its listing, which
belong to the supply stream (`purchase_offers`, `waste_listings`) and do not
exist yet. `build_impact_record()` below is the one place to wire when they
land; the calculation itself lives in app/ai/impact.py and is already tested.
"""

from __future__ import annotations

import datetime as dt

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai import impact as impact_engine
from app.core.deps import RequestLang, get_current_user, require_role
from app.core.enums import UserRole
from app.core.errors import ApiError, ErrorCode
from app.core.i18n import DEFAULT_LANG, Lang, t, translate_stored
from app.db.session import get_db
from app.models.core import User, Wilaya
from app.models.market import EmissionFactor, ImpactRecord
from app.schemas.market import (
    ImpactReportOut,
    ImpactSummaryOut,
    NationalImpactOut,
    NationalImpactRowOut,
    SubstitutionOut,
    TransportImpactOut,
)

router = APIRouter(prefix="/impact", tags=["impact"])

CODE_TRANSACTION_NOT_COMPLETED = "TRANSACTION_NOT_COMPLETED"

#: Business rule 13.12: a wilaya is published only above this many contributors.
MIN_CONTRIBUTORS_PER_WILAYA = 3

NOTE_NO_DATA = t(DEFAULT_LANG, "impact.no_data")
NOTE_ANONYMISED = t(DEFAULT_LANG, "impact.anonymised").format(
    min=MIN_CONTRIBUTORS_PER_WILAYA
)


def load_transport_factor(db: Session) -> impact_engine.Factor | None:
    """The road transport emission factor, or None when none is configured."""
    row = db.execute(
        select(EmissionFactor).where(EmissionFactor.code == impact_engine.TRANSPORT_FACTOR_CODE)
    ).scalar_one_or_none()
    if row is None:
        return None
    return impact_engine.Factor(
        code=row.code, value=row.value, unit=row.unit, source=row.source, verified=row.verified
    )


def build_impact_record(
    db: Session, facts: impact_engine.TransactionFacts, **context
) -> ImpactRecord:
    """Compute and store the impact of one completed transaction (rule 13.11).

    The caller is responsible for having checked that the collection is
    `collected` and that the waste is used in a batch — the data for that check
    lives in the supply stream.

    Args:
        db: Open session.
        facts: The transaction, for app/ai/impact.py.
        context: `batch_id`, `supplier_user_id`, `company_user_id`,
            `wilaya_id`, `category_code`, all optional, denormalised onto the
            row so /impact/me and /impact/national need no cross-stream join.

    Returns:
        The stored `ImpactRecord` (committed), inserted or updated in place.
    """
    result = impact_engine.compute_impact(facts, load_transport_factor(db))

    # One report per transaction (unique offer_id): an existing row is updated
    # in place, so recomputing after a laboratory verification does not try to
    # insert a duplicate.
    record = db.execute(
        select(ImpactRecord).where(ImpactRecord.offer_id == result.offer_id)
    ).scalar_one_or_none()
    if record is None:
        record = ImpactRecord(offer_id=result.offer_id)
        db.add(record)

    record.batch_id = context.get("batch_id")
    record.supplier_user_id = context.get("supplier_user_id")
    record.company_user_id = context.get("company_user_id")
    record.wilaya_id = context.get("wilaya_id")
    record.category_code = context.get("category_code")
    record.waste_valorised_kg = result.waste_valorised_kg
    record.waste_diverted_kg = result.waste_diverted_kg
    record.disposal_method_declared = result.disposal_method_declared
    record.transport_km = result.transport_km
    record.transport_co2e_kg = result.transport_co2e_kg
    record.substitution = result.substitution
    record.assumptions = result.assumptions + result.notes
    record.factors_version = result.factors_version

    db.commit()
    db.refresh(record)
    return record


def _report_out(
    record: ImpactRecord, db: Session, lang: Lang = DEFAULT_LANG
) -> ImpactReportOut:
    """An impact report as stored, with its notes and assumptions.

    The notes were computed in French when the transaction completed and
    written to the row, so they are translated here rather than recomputed.
    """
    batch_code = None
    if record.batch_id is not None:
        from app.models.market import ProductionBatch

        batch = db.get(ProductionBatch, record.batch_id)
        batch_code = batch.batch_code if batch else None

    factor = load_transport_factor(db)
    substitution = (
        SubstitutionOut(**record.substitution) if isinstance(record.substitution, dict) else None
    )
    return ImpactReportOut(
        offer_id=record.offer_id,
        batch_code=batch_code,
        waste_valorised_kg=record.waste_valorised_kg,
        waste_diverted_kg=record.waste_diverted_kg,
        disposal_method_declared=record.disposal_method_declared,
        transport=TransportImpactOut(
            distance_km=record.transport_km,
            co2e_kg=record.transport_co2e_kg,
            factor_source=factor.source_text if factor else impact_engine.NO_SOURCE,
        ),
        fertilizer_substitution=substitution,
        notes=[translate_stored(lang, note) for note in (record.assumptions or [])],
    )


@router.get("/me", response_model=ImpactSummaryOut)
def my_impact(
    from_date: dt.date | None = Query(default=None, alias="from"),
    to_date: dt.date | None = Query(default=None, alias="to"),
    current_user: User = Depends(require_role(UserRole.farmer, UserRole.company)),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> ImpactSummaryOut:
    """Cumulative indicators of the calling actor (RF-I2)."""
    stmt = select(
        func.count(ImpactRecord.id),
        func.coalesce(func.sum(ImpactRecord.waste_valorised_kg), 0.0),
        func.coalesce(func.sum(ImpactRecord.waste_diverted_kg), 0.0),
        func.coalesce(func.sum(ImpactRecord.transport_co2e_kg), 0.0),
    )
    if current_user.role is UserRole.farmer:
        stmt = stmt.where(ImpactRecord.supplier_user_id == current_user.id)
    else:
        stmt = stmt.where(ImpactRecord.company_user_id == current_user.id)
    stmt = _between(stmt, from_date, to_date)

    count, valorised, diverted, co2e = db.execute(stmt).one()
    notes = [t(lang, "impact.disposal_declarative"), t(lang, "impact.indicative")]
    if not count:
        notes.insert(0, t(lang, "impact.no_data"))
    return ImpactSummaryOut(
        from_date=from_date,
        to_date=to_date,
        transactions=int(count),
        waste_valorised_kg=round(float(valorised), 3),
        waste_diverted_kg=round(float(diverted), 3),
        transport_co2e_kg=round(float(co2e), 2),
        notes=notes,
    )


@router.get("/national", response_model=NationalImpactOut)
def national_impact(
    from_date: dt.date | None = Query(default=None, alias="from"),
    to_date: dt.date | None = Query(default=None, alias="to"),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> NationalImpactOut:
    """Public dashboard, aggregated and anonymised (RF-I3, rule 13.12)."""
    contributors_stmt = _between(
        select(
            ImpactRecord.wilaya_id,
            func.count(func.distinct(ImpactRecord.supplier_user_id)),
        ).group_by(ImpactRecord.wilaya_id),
        from_date,
        to_date,
    )
    contributors = {row[0]: int(row[1]) for row in db.execute(contributors_stmt).all()}

    rows_stmt = _between(
        select(
            ImpactRecord.wilaya_id,
            ImpactRecord.category_code,
            func.coalesce(func.sum(ImpactRecord.waste_valorised_kg), 0.0),
            func.coalesce(func.sum(ImpactRecord.waste_diverted_kg), 0.0),
            func.count(func.distinct(ImpactRecord.supplier_user_id)),
        ).group_by(ImpactRecord.wilaya_id, ImpactRecord.category_code),
        from_date,
        to_date,
    )

    names = {row[0]: row[1] for row in db.execute(select(Wilaya.id, Wilaya.name_fr)).all()}
    items: list[NationalImpactRowOut] = []
    hidden: set[int | None] = set()
    for wilaya_id, category, valorised, diverted, row_contributors in db.execute(rows_stmt).all():
        if contributors.get(wilaya_id, 0) < MIN_CONTRIBUTORS_PER_WILAYA:
            hidden.add(wilaya_id)
            continue
        items.append(
            NationalImpactRowOut(
                wilaya=names.get(wilaya_id),
                category=category,
                waste_valorised_kg=round(float(valorised), 3),
                waste_diverted_kg=round(float(diverted), 3),
                contributors=int(row_contributors),
            )
        )

    notes = [
        t(lang, "impact.anonymised").format(min=MIN_CONTRIBUTORS_PER_WILAYA),
        t(lang, "impact.disposal_declarative"),
        t(lang, "impact.indicative"),
    ]
    if not items:
        notes.insert(0, t(lang, "impact.no_data"))
    return NationalImpactOut(
        from_date=from_date,
        to_date=to_date,
        items=sorted(items, key=lambda row: (-row.waste_valorised_kg, row.wilaya or "")),
        hidden_wilayas=len(hidden),
        notes=notes,
    )


@router.get("/offers/{offer_id}", response_model=ImpactReportOut)
def offer_impact(
    offer_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> ImpactReportOut:
    """Impact report of one transaction, for its actors and for an admin.

    Business rule 13.11: a report exists only for a transaction whose
    collection is `collected` and whose waste is used in a batch. Until the
    supply stream's tables exist, no record can be created, and an offer with
    no record answers 409.
    """
    record = db.execute(
        select(ImpactRecord).where(ImpactRecord.offer_id == offer_id)
    ).scalar_one_or_none()

    if record is None:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Aucun rapport d'impact pour l'offre {offer_id} : un rapport existe une fois la "
            "collecte 'collectee' et la matiere utilisee dans un lot (regle metier 13.11).",
            code=CODE_TRANSACTION_NOT_COMPLETED,
            en=f"No impact report for offer {offer_id}: a report exists once the collection "
               "is 'collected' and the material is used in a batch.",
        )

    concerned = current_user.id in {record.supplier_user_id, record.company_user_id}
    if not (concerned or current_user.role is UserRole.admin):
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Ce rapport d'impact concerne les acteurs d'une autre transaction",
            code=ErrorCode.FORBIDDEN,
            en="This impact report belongs to another transaction",
        )
    return _report_out(record, db, lang)


def _between(stmt, from_date: dt.date | None, to_date: dt.date | None):
    """Apply the optional `from` / `to` filters on `created_at`."""
    if from_date is not None:
        stmt = stmt.where(ImpactRecord.created_at >= dt.datetime.combine(from_date, dt.time.min))
    if to_date is not None:
        stmt = stmt.where(ImpactRecord.created_at <= dt.datetime.combine(to_date, dt.time.max))
    return stmt
