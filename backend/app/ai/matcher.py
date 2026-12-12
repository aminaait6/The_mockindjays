"""Circular Matcher (IA-2) and opportunity radar (IA-5).

Hard rules first, then a weighted score, then a template explanation. No
model, no learning: SRS v2.0 forbids learning until real data exists, and asks
for the weights and parameters to be visible and editable. They are the module
constants below, and every endpoint returns them next to its results.

Hard rules (CA-4: a listing outside the criteria never appears):
    - the listing's category is one the company accepts
    - the quantity is at least the company's minimum
    - the distance is within the company's maximum

Units: kg, DZD per kg, km. Everything here is a pure function.
"""

from __future__ import annotations

import datetime as dt
import math
from dataclasses import dataclass, field

from app.core.i18n import DEFAULT_LANG, Lang, t

#: Score weights, visible and editable (IA-2). They sum to 1.
WEIGHTS: dict[str, float] = {
    "type": 0.30,
    "quantity": 0.25,
    "distance": 0.30,
    "timing": 0.15,
}

#: Transport cost parameter, in DZD per tonne and per km. An editable
#: parameter, not sourced data (SRS 8): shown with every estimate.
TRANSPORT_COST_DZD_PER_T_KM = 25.0
TRANSPORT_COST_SOURCE = "paramètre modifiable, à confirmer auprès d'un transporteur local"

#: Distance used for the decay when the company set no maximum.
DEFAULT_DISTANCE_HORIZON_KM = 200.0

#: A lot available within this many days still scores full marks on timing.
TIMING_HORIZON_DAYS = 30

#: Radar defaults (IA-5). Shown with the clusters.
DEFAULT_RADAR_RADIUS_KM = 25.0
MIN_LISTINGS_FOR_ALERT = 2

EARTH_RADIUS_KM = 6371.0

#: French wording, kept as constants because the tests and the API schema
#: read them. `app.core.i18n` holds each string and its English twin.
FLAG_POSITION_UNKNOWN = t(DEFAULT_LANG, "matcher.flag_position_unknown")
FLAG_NEEDS_VERIFICATION = t(DEFAULT_LANG, "matcher.flag_needs_verification")
FLAG_CONTAMINATION = t(DEFAULT_LANG, "matcher.flag_contamination")


def haversine_km(
    lat1: float | None, lng1: float | None, lat2: float | None, lng2: float | None
) -> float:
    """Great-circle distance in km, or `inf` when a position is missing."""
    if None in (lat1, lng1, lat2, lng2):
        return math.inf
    phi1, phi2 = math.radians(float(lat1)), math.radians(float(lat2))
    delta_phi = phi2 - phi1
    delta_lambda = math.radians(float(lng2) - float(lng1))
    a = (
        math.sin(delta_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2) ** 2
    )
    return round(2 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a))), 1)


def transport_cost_dzd(
    distance_km: float | None, quantity_kg: float, rate_dzd_per_t_km: float | None = None
) -> float | None:
    """`distance (km) x mass (t) x rate`, or None when the distance is unknown."""
    if distance_km is None or math.isinf(distance_km):
        return None
    rate = TRANSPORT_COST_DZD_PER_T_KM if rate_dzd_per_t_km is None else rate_dzd_per_t_km
    return round(distance_km * (quantity_kg / 1000.0) * rate)


@dataclass(frozen=True)
class CompanyCriteria:
    """The matching criteria of a company profile (RF-E1)."""

    accepted_categories: tuple[str, ...] = ()
    min_qty_kg: float | None = None
    max_distance_km: float | None = None
    capacity_kg_month: float | None = None
    lat: float | None = None
    lng: float | None = None


@dataclass(frozen=True)
class ListingFacts:
    """What the matcher needs to know about an open listing."""

    listing_id: int
    category_code: str
    quantity_kg: float
    wilaya: str | None = None
    lat: float | None = None
    lng: float | None = None
    available_from: dt.date | None = None
    needs_verification: bool = False
    contamination_visible: bool = False


@dataclass
class Match:
    """One ranked listing, with the breakdown that produced its score."""

    listing_id: int
    category: str
    quantity_kg: float
    wilaya: str | None
    score: float
    distance_km: float | None
    est_transport_dzd: float | None
    breakdown: dict[str, float] = field(default_factory=dict)
    explanation: str = ""
    flags: list[str] = field(default_factory=list)


@dataclass
class Cluster:
    """A group of nearby listings of the same category (IA-5)."""

    category: str
    center: dict[str, float]
    total_kg: float
    listing_ids: list[int] = field(default_factory=list)


# --------------------------------------------------------------------------- #
# Component scores
# --------------------------------------------------------------------------- #
def quantity_score(quantity_kg: float, criteria: CompanyCriteria) -> float:
    """How well the lot size fits the plant, from its monthly capacity.

    A lot that fills the month scores 1. Without a capacity, the minimum
    quantity stands in (ten times the minimum is a full score); without
    either, the component is neutral.
    """
    if criteria.capacity_kg_month and criteria.capacity_kg_month > 0:
        return round(min(1.0, quantity_kg / criteria.capacity_kg_month), 2)
    if criteria.min_qty_kg and criteria.min_qty_kg > 0:
        return round(min(1.0, quantity_kg / (10 * criteria.min_qty_kg)), 2)
    return 0.5


def distance_score(distance_km: float | None, criteria: CompanyCriteria) -> float:
    """Linear decay over the company's radius; 0 when the distance is unknown."""
    if distance_km is None or math.isinf(distance_km):
        return 0.0
    horizon = criteria.max_distance_km or DEFAULT_DISTANCE_HORIZON_KM
    if horizon <= 0:
        return 0.0
    return round(max(0.0, 1.0 - distance_km / horizon), 2)


def timing_score(available_from: dt.date | None, today: dt.date | None = None) -> float:
    """1 for a lot available now, decaying over `TIMING_HORIZON_DAYS`."""
    if available_from is None:
        return 1.0
    today = today or dt.date.today()
    days = (available_from - today).days
    if days <= 0:
        return 1.0
    return round(max(0.0, 1.0 - days / TIMING_HORIZON_DAYS), 2)


def explain(
    match_breakdown: dict[str, float],
    distance_km: float | None,
    criteria: CompanyCriteria,
    available_from: dt.date | None,
    lang: Lang = DEFAULT_LANG,
) -> str:
    """Template explanation, built only from the computed components."""
    parts = [t(lang, "matcher.category_accepted")]
    if distance_km is None or math.isinf(distance_km):
        parts.append(t(lang, "matcher.distance_unknown"))
    else:
        horizon = criteria.max_distance_km or DEFAULT_DISTANCE_HORIZON_KM
        near = distance_km <= horizon / 3
        parts.append(t(lang, "matcher.close" if near else "matcher.in_radius"))
    if criteria.min_qty_kg:
        parts.append(t(lang, "matcher.above_minimum"))
    if match_breakdown.get("timing", 1.0) >= 1.0:
        parts.append(t(lang, "matcher.available_now"))
    elif available_from is not None:
        parts.append(
            t(lang, "matcher.available_from").format(date=available_from.isoformat())
        )
    return ", ".join(parts).capitalize() + "."


def score_listing(
    listing: ListingFacts,
    criteria: CompanyCriteria,
    today: dt.date | None = None,
    lang: Lang = DEFAULT_LANG,
) -> Match | None:
    """Score one listing, or return None when a hard rule excludes it (CA-4)."""
    if listing.category_code not in criteria.accepted_categories:
        return None
    if criteria.min_qty_kg is not None and listing.quantity_kg < criteria.min_qty_kg:
        return None

    distance = haversine_km(criteria.lat, criteria.lng, listing.lat, listing.lng)
    position_known = not math.isinf(distance)
    if (
        position_known
        and criteria.max_distance_km is not None
        and distance > criteria.max_distance_km
    ):
        return None

    breakdown = {
        "type": 1.0,
        "quantity": quantity_score(listing.quantity_kg, criteria),
        "distance": distance_score(distance if position_known else None, criteria),
        "timing": timing_score(listing.available_from, today),
    }
    score = round(sum(WEIGHTS[key] * value for key, value in breakdown.items()), 2)

    flags: list[str] = []
    if not position_known:
        flags.append(FLAG_POSITION_UNKNOWN)
    if listing.needs_verification:
        flags.append(FLAG_NEEDS_VERIFICATION)
    if listing.contamination_visible:
        flags.append(FLAG_CONTAMINATION)

    return Match(
        listing_id=listing.listing_id,
        category=listing.category_code,
        quantity_kg=listing.quantity_kg,
        wilaya=listing.wilaya,
        score=score,
        distance_km=distance if position_known else None,
        est_transport_dzd=transport_cost_dzd(
            distance if position_known else None, listing.quantity_kg
        ),
        breakdown=breakdown,
        explanation=explain(
            breakdown,
            distance if position_known else None,
            criteria,
            listing.available_from,
            lang,
        ),
        flags=flags,
    )


def rank_matches(
    listings: list[ListingFacts],
    criteria: CompanyCriteria,
    limit: int = 20,
    today: dt.date | None = None,
    lang: Lang = DEFAULT_LANG,
) -> list[Match]:
    """Score every listing and return the best ones, highest score first."""
    matches = [
        match
        for match in (score_listing(listing, criteria, today, lang) for listing in listings)
        if match is not None
    ]
    matches.sort(key=lambda m: (-m.score, m.distance_km if m.distance_km is not None else math.inf,
                                m.listing_id))
    return matches[:limit]


# --------------------------------------------------------------------------- #
# Opportunity radar (IA-5)
# --------------------------------------------------------------------------- #
def cluster_listings(
    listings: list[ListingFacts], radius_km: float = DEFAULT_RADAR_RADIUS_KM
) -> list[Cluster]:
    """Group nearby listings of the same category.

    Greedy clustering: the largest unassigned lot of a category seeds a
    cluster, every unassigned lot of that category within `radius_km` joins it,
    and the centre is the mass-weighted mean of its members. Deterministic and
    explainable, which is what IA-5 asks for; listings without a position are
    left out, since a cluster is a place.
    """
    clusters: list[Cluster] = []
    by_category: dict[str, list[ListingFacts]] = {}
    for listing in listings:
        if listing.lat is None or listing.lng is None:
            continue
        by_category.setdefault(listing.category_code, []).append(listing)

    for category, group in sorted(by_category.items()):
        remaining = sorted(group, key=lambda item: (-item.quantity_kg, item.listing_id))
        while remaining:
            seed = remaining.pop(0)
            members = [seed]
            still_remaining: list[ListingFacts] = []
            for candidate in remaining:
                if haversine_km(seed.lat, seed.lng, candidate.lat, candidate.lng) <= radius_km:
                    members.append(candidate)
                else:
                    still_remaining.append(candidate)
            remaining = still_remaining

            total_kg = sum(member.quantity_kg for member in members)
            weight = total_kg or float(len(members))
            clusters.append(
                Cluster(
                    category=category,
                    center={
                        "lat": round(
                            sum(m.lat * (m.quantity_kg or 1) for m in members) / weight, 4
                        ),
                        "lng": round(
                            sum(m.lng * (m.quantity_kg or 1) for m in members) / weight, 4
                        ),
                    },
                    total_kg=round(total_kg, 2),
                    listing_ids=[m.listing_id for m in members],
                )
            )

    clusters.sort(key=lambda cluster: (-cluster.total_kg, cluster.category))
    return clusters


def cluster_alerts(
    clusters: list[Cluster],
    radius_km: float = DEFAULT_RADAR_RADIUS_KM,
    min_listings: int = MIN_LISTINGS_FOR_ALERT,
    lang: Lang = DEFAULT_LANG,
) -> list[str]:
    """Shared-collection opportunities, as sentences built from the clusters."""
    alerts: list[str] = []
    for cluster in clusters:
        if len(cluster.listing_ids) >= min_listings:
            alerts.append(
                t(lang, "matcher.cluster").format(
                    count=len(cluster.listing_ids),
                    category=cluster.category,
                    total=cluster.total_kg,
                    radius=radius_km,
                )
            )
    return alerts


def parameters(radius_km: float | None = None) -> dict[str, object]:
    """Every parameter behind the numbers, returned with each result (IA-2, IA-5)."""
    return {
        "weights": dict(WEIGHTS),
        "transport_cost_dzd_per_t_km": TRANSPORT_COST_DZD_PER_T_KM,
        "transport_cost_source": TRANSPORT_COST_SOURCE,
        "distance_horizon_km": DEFAULT_DISTANCE_HORIZON_KM,
        "timing_horizon_days": TIMING_HORIZON_DAYS,
        "radius_km": radius_km if radius_km is not None else DEFAULT_RADAR_RADIUS_KM,
        "min_listings_for_alert": MIN_LISTINGS_FOR_ALERT,
        "learning": "none: hard rules and a weighted score only, no model is trained",
    }
