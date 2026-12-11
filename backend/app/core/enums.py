"""Enumerated values shared by the whole GHALLA API.

Single source of truth for SRS v2.0 section 10.1 "Enumerated values". Both
backend work streams (supply side and market side) import from here, so a
status string is never spelled two different ways.

The wire format is always the lowercase `value` of the member, e.g.
`{"status": "in_progress"}`. Persist these with
`SAEnum(..., native_enum=False, validate_strings=True)` so the same models run
on SQLite (local dev) and on Supabase Postgres.

Units convention (SRS 10.1), applied everywhere in this API:
    - quantities  : kilograms  -> field names end in `_kg`
    - prices      : DZD per kg -> field names end in `_per_kg_dzd`
    - distances   : kilometers -> field names end in `_km`
    - dates/times : ISO 8601
"""

from __future__ import annotations

import enum


class StrEnum(str, enum.Enum):
    """`str` mixin enum: compares equal to its value and serialises as a string."""

    def __str__(self) -> str:  # pragma: no cover - cosmetic
        return str(self.value)


class UserRole(StrEnum):
    """Who the user is in the circular loop (SRS 4 "Actors and roles").

    Deliberate departure from SRS v2.0, which has a `supplier` and a `buyer`:
    both are farmers, and on the ground they are the same person. A farm that
    sells its date palm fronds in March is a farm that buys compost in
    October, and making it hold two accounts to do so was the single largest
    piece of friction in the product. So there is one `farmer` role that does
    both. See docs/decisions.md.
    """

    farmer = "farmer"    # farm: sells its agricultural waste and buys fertilizer
    company = "company"  # company that processes waste into a product
    admin = "admin"      # platform administrator (never self-registered)


#: Roles a visitor may pick at registration. RF-T1: "role choice (except admin)".
SELF_SERVICE_ROLES: frozenset[UserRole] = frozenset({UserRole.farmer, UserRole.company})


class ListingStatus(StrEnum):
    """`listing.status` — lifecycle of a waste listing."""

    open = "open"
    reserved = "reserved"
    collected = "collected"
    closed = "closed"


class OfferStatus(StrEnum):
    """`offer.status` — lifecycle of a company's purchase offer."""

    pending = "pending"
    accepted = "accepted"
    rejected = "rejected"
    withdrawn = "withdrawn"


class CollectionStatus(StrEnum):
    """`collection_status` — transport, simulated by a status (SRS 3).

    Business rule 13.3: the order is pending -> scheduled -> collected, with no
    going back. See `COLLECTION_TRANSITIONS`.
    """

    pending = "pending"
    scheduled = "scheduled"
    collected = "collected"


class BatchStatus(StrEnum):
    """`batch.status` — lifecycle of a production batch."""

    planned = "planned"
    in_progress = "in_progress"
    completed = "completed"


class ProductClass(StrEnum):
    """`product_class` — what the company publishes from a completed batch.

    An amendment improves soil structure and organic matter; it does not
    replace an NPK fertilizer (SRS 1.7).
    """

    compost = "compost"
    amendment = "amendment"
    fertilizer = "fertilizer"


class OrderStatus(StrEnum):
    """`order.status` — lifecycle of a buyer's order."""

    placed = "placed"
    confirmed = "confirmed"
    delivered = "delivered"
    cancelled = "cancelled"


class DisposalMethod(StrEnum):
    """`disposal_method` — how the waste would be disposed of today (RF-F7).

    Declarative: business rule 13.14 states the "waste diverted" indicator does
    not verify this value and must say so.
    """

    burned = "burned"
    dumped = "dumped"
    spread = "spread"
    other = "other"
    unknown = "unknown"


#: Disposal methods that count towards "waste diverted" (SRS 14).
DIVERTED_DISPOSAL_METHODS: frozenset[DisposalMethod] = frozenset(
    {DisposalMethod.burned, DisposalMethod.dumped}
)

#: Allowed forward transitions, so both work streams refuse the same 409s.
#: Business rules 13.3 (collection), 13.5 (batch) and 13.7 (order).
COLLECTION_TRANSITIONS: dict[CollectionStatus, frozenset[CollectionStatus]] = {
    CollectionStatus.pending: frozenset({CollectionStatus.scheduled, CollectionStatus.collected}),
    CollectionStatus.scheduled: frozenset({CollectionStatus.collected}),
    CollectionStatus.collected: frozenset(),
}

BATCH_TRANSITIONS: dict[BatchStatus, frozenset[BatchStatus]] = {
    BatchStatus.planned: frozenset({BatchStatus.in_progress}),
    BatchStatus.in_progress: frozenset({BatchStatus.completed}),
    BatchStatus.completed: frozenset(),
}

ORDER_TRANSITIONS: dict[OrderStatus, frozenset[OrderStatus]] = {
    OrderStatus.placed: frozenset({OrderStatus.confirmed, OrderStatus.cancelled}),
    OrderStatus.confirmed: frozenset({OrderStatus.delivered, OrderStatus.cancelled}),
    OrderStatus.delivered: frozenset(),
    OrderStatus.cancelled: frozenset(),
}

__all__ = [
    "BATCH_TRANSITIONS",
    "BatchStatus",
    "COLLECTION_TRANSITIONS",
    "CollectionStatus",
    "DIVERTED_DISPOSAL_METHODS",
    "DisposalMethod",
    "ListingStatus",
    "ORDER_TRANSITIONS",
    "OfferStatus",
    "OrderStatus",
    "ProductClass",
    "SELF_SERVICE_ROLES",
    "StrEnum",
    "UserRole",
]
