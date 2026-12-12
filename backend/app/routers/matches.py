"""Matching, radar and regional resources - SRS v2.0 section 10.4.

`GET /matches` is IA-2, `GET /radar` is IA-5, `GET /resources/regional` is a
plain SQL aggregation. The engine itself is in `app/ai/matcher.py`: hard rules
from the company profile, then a weighted score, then a template explanation.
No learning, and every endpoint returns the parameters behind its numbers.

`GET /resources/seasonality` (SRS 10.4) is not implemented: it needs the
`resource_calendar` reference table, which no sourced data exists for yet, and
the SRS lists seasonality first in what to cut (section 18).
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai import matcher
from app.core.deps import RequestLang, get_current_user, require_role
from app.core.enums import ListingStatus, UserRole
from app.core.errors import ApiError, ErrorCode
from app.core.i18n import DEFAULT_LANG, t
from app.db.session import get_db
from app.models.core import CompanyProfile, User, WasteCategory, Wilaya
from app.models.supply import WasteListing

router = APIRouter(tags=["matching"])

CODE_PROFILE_INCOMPLETE = "COMPANY_CRITERIA_MISSING"

#: A matcher explanation is a template, never a model sentence.
DISCLAIMER = t(DEFAULT_LANG, "matches.disclaimer")


# --------------------------------------------------------------------------- #
# Schemas
# --------------------------------------------------------------------------- #
class MatchOut(BaseModel):
    listing_id: int
    category: str
    quantity_kg: float
    wilaya: str | None = None
    score: float = Field(description="Weighted score between 0 and 1")
    distance_km: float | None = None
    est_transport_dzd: float | None = Field(
        default=None, description="distance x tonnes x the rate parameter"
    )
    breakdown: dict[str, float]
    explanation: str
    flags: list[str] = Field(default_factory=list)


class CriteriaOut(BaseModel):
    """The hard rules applied, so the company can see why a lot is missing."""

    accepted_categories: list[str]
    min_qty_kg: float | None = None
    max_distance_km: float | None = None
    capacity_kg_month: float | None = None
    position_known: bool


class MatchesOut(BaseModel):
    items: list[MatchOut]
    total: int
    criteria: CriteriaOut
    parameters: dict
    disclaimer: str = DISCLAIMER


class ClusterOut(BaseModel):
    category: str
    center: dict[str, float]
    total_kg: float
    listing_ids: list[int]
    listings_count: int


class RadarOut(BaseModel):
    clusters: list[ClusterOut]
    alerts: list[str]
    parameters: dict


class RegionalRowOut(BaseModel):
    wilaya: str | None = None
    wilaya_code: int | None = None
    category: str
    listings: int
    total_kg: float
    avg_price_dzd_per_kg: float | None = None


class RegionalOut(BaseModel):
    items: list[RegionalRowOut]
    total_kg: float
    note: str


REGIONAL_NOTE = (
    "Open listings published on the platform only: not a regional production estimate."
)


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #
def _criteria(db: Session, company: User) -> matcher.CompanyCriteria:
    """Build the matching criteria from the company profile (RF-E1)."""
    profile = db.execute(
        select(CompanyProfile).where(CompanyProfile.user_id == company.id)
    ).scalar_one_or_none()
    if profile is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND,
            "Aucun profil d'entreprise : renseignez accepted_categories, min_qty_kg et "
            "max_distance_km avec PATCH /auth/me/company",
            code=ErrorCode.COMPANY_PROFILE_MISSING,
            en="No company profile: set accepted_categories, min_qty_kg and max_distance_km "
               "with PATCH /auth/me/company",
        )
    categories = tuple(profile.accepted_categories or ())
    if not categories:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "Votre profil n'accepte aucune catégorie de déchet : aucune correspondance possible",
            code=CODE_PROFILE_INCOMPLETE,
            en="Your profile accepts no waste category, so no match is possible",
        )
    return matcher.CompanyCriteria(
        accepted_categories=categories,
        min_qty_kg=profile.min_qty_kg,
        max_distance_km=profile.max_distance_km,
        capacity_kg_month=profile.capacity_kg_month,
        lat=company.lat,
        lng=company.lng,
    )


def _open_listings(
    db: Session, category_codes: list[str] | None = None
) -> list[matcher.ListingFacts]:
    """Every open listing as matcher facts, with its category code and wilaya."""
    stmt = (
        select(WasteListing, WasteCategory.code, Wilaya.name_fr)
        .join(WasteCategory, WasteCategory.id == WasteListing.category_id)
        .outerjoin(Wilaya, Wilaya.id == WasteListing.wilaya_id)
        .where(WasteListing.status == ListingStatus.open)
    )
    if category_codes:
        stmt = stmt.where(WasteCategory.code.in_(category_codes))
    return [
        matcher.ListingFacts(
            listing_id=listing.id,
            category_code=code,
            quantity_kg=listing.quantity_kg,
            wilaya=wilaya_name,
            lat=listing.lat,
            lng=listing.lng,
            available_from=listing.available_from,
            needs_verification=listing.needs_verification,
            contamination_visible=listing.contamination_visible,
        )
        for listing, code, wilaya_name in db.execute(stmt).unique().all()
    ]


# --------------------------------------------------------------------------- #
# GET /matches (IA-2)
# --------------------------------------------------------------------------- #
@router.get("/matches", response_model=MatchesOut)
def get_matches(
    limit: int = Query(default=20, ge=1, le=100),
    category: str | None = Query(default=None, description="Restrict to one category code"),
    company: User = Depends(require_role(UserRole.company)),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> MatchesOut:
    """Listings ranked for this company (RF-E3).

    The hard rules come first: a listing whose category is not accepted, whose
    quantity is below the minimum or which is beyond the maximum distance never
    appears, whatever its score would have been (CA-4). The criteria applied
    are returned next to the results.
    """
    criteria = _criteria(db, company)
    wanted = [category] if category else list(criteria.accepted_categories)
    listings = _open_listings(db, wanted)
    # A company's own listings cannot happen (roles differ), so no filter needed.
    matches = matcher.rank_matches(listings, criteria, limit=limit, lang=lang)

    return MatchesOut(
        items=[
            MatchOut(
                listing_id=match.listing_id,
                category=match.category,
                quantity_kg=match.quantity_kg,
                wilaya=match.wilaya,
                score=match.score,
                distance_km=match.distance_km,
                est_transport_dzd=match.est_transport_dzd,
                breakdown=match.breakdown,
                explanation=match.explanation,
                flags=match.flags,
            )
            for match in matches
        ],
        total=len(matches),
        criteria=CriteriaOut(
            accepted_categories=list(criteria.accepted_categories),
            min_qty_kg=criteria.min_qty_kg,
            max_distance_km=criteria.max_distance_km,
            capacity_kg_month=criteria.capacity_kg_month,
            position_known=criteria.lat is not None and criteria.lng is not None,
        ),
        parameters=matcher.parameters(),
        disclaimer=t(lang, "matches.disclaimer"),
    )


# --------------------------------------------------------------------------- #
# GET /radar (IA-5)
# --------------------------------------------------------------------------- #
@router.get("/radar", response_model=RadarOut)
def get_radar(
    radius_km: float = Query(default=matcher.DEFAULT_RADAR_RADIUS_KM, gt=0, le=500),
    category: str | None = Query(default=None, description="Restrict to one category code"),
    current_user: User = Depends(require_role(UserRole.company, UserRole.admin)),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> RadarOut:
    """Nearby open listings grouped into collection opportunities (RF-E7).

    Distance clustering by category, with the radius and the alert threshold
    returned: a cluster is an opportunity to share one collection round, not a
    prediction.
    """
    listings = _open_listings(db, [category] if category else None)
    clusters = matcher.cluster_listings(listings, radius_km)
    return RadarOut(
        clusters=[
            ClusterOut(
                category=cluster.category,
                center=cluster.center,
                total_kg=cluster.total_kg,
                listing_ids=cluster.listing_ids,
                listings_count=len(cluster.listing_ids),
            )
            for cluster in clusters
        ],
        alerts=matcher.cluster_alerts(clusters, radius_km, lang=lang),
        parameters=matcher.parameters(radius_km),
    )


# --------------------------------------------------------------------------- #
# GET /resources/regional
# --------------------------------------------------------------------------- #
@router.get("/resources/regional", response_model=RegionalOut)
def regional_resources(
    category: str | None = Query(default=None, description="Restrict to one category code"),
    wilaya: str | None = Query(default=None, description="Restrict to one wilaya"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RegionalOut:
    """Open volumes by wilaya and category (RF-E8), aggregated in SQL.

    What is published on the platform, never an estimate of what the region
    produces: the note says so, as rule 13.13 requires of any figure without a
    source.
    """
    stmt = (
        select(
            Wilaya.id,
            Wilaya.name_fr,
            WasteCategory.code,
            func.count(WasteListing.id),
            func.sum(WasteListing.quantity_kg),
            func.avg(WasteListing.price_per_kg_dzd),
        )
        .select_from(WasteListing)
        .join(WasteCategory, WasteCategory.id == WasteListing.category_id)
        .outerjoin(Wilaya, Wilaya.id == WasteListing.wilaya_id)
        .where(WasteListing.status == ListingStatus.open)
        .group_by(Wilaya.id, Wilaya.name_fr, WasteCategory.code)
        .order_by(func.sum(WasteListing.quantity_kg).desc())
    )
    if category is not None:
        stmt = stmt.where(WasteCategory.code == category)
    if wilaya is not None:
        from app.services.reference import resolve_wilaya

        target = resolve_wilaya(db, wilaya)
        stmt = stmt.where(WasteListing.wilaya_id == (target.id if target else None))

    rows = db.execute(stmt).all()
    items = [
        RegionalRowOut(
            wilaya=name,
            wilaya_code=wilaya_id,
            category=code,
            listings=int(count),
            total_kg=round(float(total or 0), 2),
            avg_price_dzd_per_kg=round(float(avg), 2) if avg is not None else None,
        )
        for wilaya_id, name, code, count, total, avg in rows
    ]
    return RegionalOut(
        items=items,
        total_kg=round(sum(item.total_kg for item in items), 2),
        note=REGIONAL_NOTE,
    )
