"""Waste listing endpoints — SRS v2.0 section 10.3 (`/waste`, `/ai/classify-waste`).

Two routers live here: `router` under `/waste`, and `ai_router` for
`POST /ai/classify-waste`, which the SRS places outside the `/waste` prefix.

The request and response models are declared in this module rather than in
`app/schemas/`: the supply stream owns no schema file yet, and keeping them
next to their endpoints avoids touching a module another branch may be editing.
They belong in `app/schemas/supply.py` once the two streams are merged.

Image URLs: a list response carries `has_image` and `image_path` only, because
signing one URL per row would mean one Supabase call per row. The single-object
responses (`POST /waste`, `GET /waste/{id}`) carry the signed `image_url`.
"""

from __future__ import annotations

import datetime as dt
import json
import math
import uuid
from typing import Any

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai import vision
from app.ai.matcher import haversine_km
from app.core.deps import RequestLang, get_current_user, require_role
from app.core.enums import DisposalMethod, ListingStatus, UserRole
from app.core.errors import ApiError, ErrorCode
from app.core.i18n import DEFAULT_LANG
from app.core.pagination import Page, PageParams
from app.db.session import get_db
from app.models.core import User, WasteCategory
from app.models.supply import PurchaseOffer, WasteListing
from app.services import storage
from app.services.reference import resolve_wilaya

router = APIRouter(prefix="/waste", tags=["waste"])
ai_router = APIRouter(prefix="/ai", tags=["ai"])

CODE_LISTING_NOT_OPEN = "LISTING_NOT_OPEN"
CODE_LISTING_RESERVED = "LISTING_ALREADY_RESERVED"

#: Radius used when `near` is given without `radius_km`.
DEFAULT_SEARCH_RADIUS_KM = 50.0

#: Bucket for listing photos.
IMAGE_BUCKET = storage.BUCKET_LISTINGS


# --------------------------------------------------------------------------- #
# Schemas
# --------------------------------------------------------------------------- #
class AiResultOut(BaseModel):
    """The IA-1 photo result (SRS 10.11), as returned and as stored."""

    category_code: str | None = None
    confidence: float
    visible_condition: str | None = None
    contamination_visible: bool = False
    needs_verification: bool
    suggested_pathways: list[str] = Field(default_factory=list)
    disclaimer: str
    unavailable_reason: str | None = Field(
        default=None, description="Set when the photo could not be classified (CA-3)"
    )


class ListingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    supplier_id: uuid.UUID
    category: str | None = Field(default=None, description="Waste category code")
    category_id: int
    quantity_kg: float
    price_per_kg_dzd: float
    total_dzd: float
    wilaya: str | None = None
    wilaya_code: int | None = None
    lat: float | None = None
    lng: float | None = None
    available_from: dt.date | None = None
    description: str | None = None
    status: ListingStatus
    disposal_method: DisposalMethod
    has_image: bool = False
    image_path: str | None = None
    image_url: str | None = Field(
        default=None, description="Signed URL; single-object responses only"
    )
    ai: AiResultOut | None = None
    needs_verification: bool = False
    contamination_visible: bool = False
    is_demo: bool = False
    offers_count: int | None = Field(default=None, description="Set on /waste/mine and /waste/{id}")
    created_at: dt.datetime


class ListingUpdateIn(BaseModel):
    """PATCH /waste/{id}: only the fields SRS 10.3 allows."""

    quantity_kg: float | None = Field(default=None, gt=0)
    price_per_kg_dzd: float | None = Field(default=None, ge=0)
    available_from: dt.date | None = None
    description: str | None = Field(default=None, max_length=2000)
    status: ListingStatus | None = Field(
        default=None, description="Only 'closed' is accepted (SRS 10.3)"
    )


# --------------------------------------------------------------------------- #
# Serialisation
# --------------------------------------------------------------------------- #
def listing_out(
    listing: WasteListing,
    *,
    category_code: str | None = None,
    offers_count: int | None = None,
    with_image_url: bool = False,
) -> ListingOut:
    image_url = None
    if with_image_url and listing.image_path:
        try:
            bucket, _, path = listing.image_path.partition("/")
            image_url = storage.signed_url(bucket, path)
        except storage.StorageError:  # pragma: no cover - needs Supabase
            image_url = None

    return ListingOut(
        id=listing.id,
        supplier_id=listing.supplier_user_id,
        category=category_code,
        category_id=listing.category_id,
        quantity_kg=listing.quantity_kg,
        price_per_kg_dzd=listing.price_per_kg_dzd,
        total_dzd=listing.total_dzd,
        wilaya=listing.wilaya.name_fr if listing.wilaya else None,
        wilaya_code=listing.wilaya_id,
        lat=listing.lat,
        lng=listing.lng,
        available_from=listing.available_from,
        description=listing.description,
        status=listing.status,
        disposal_method=listing.disposal_method,
        has_image=bool(listing.image_path),
        image_path=listing.image_path,
        image_url=image_url,
        ai=_ai_out(listing.ai_result),
        needs_verification=listing.needs_verification,
        contamination_visible=listing.contamination_visible,
        is_demo=listing.is_demo,
        offers_count=offers_count,
        created_at=listing.created_at,
    )


def _ai_out(payload: dict[str, Any] | None) -> AiResultOut | None:
    """Read back a stored AI result without trusting its shape.

    `ai_result` is kept as the client sent it, so a key may be missing. A
    result whose `needs_verification` is absent is treated as to-verify rather
    than dropped: the flag is the safe default (IA-1).
    """
    if not payload:
        return None
    known = {key: value for key, value in payload.items() if key in AiResultOut.model_fields}
    defaults = {
        "confidence": 0.0,
        "needs_verification": True,
        "disclaimer": vision.DISCLAIMER,
    }
    try:
        return AiResultOut.model_validate({**defaults, **known})
    except ValidationError:
        return None


def _category_codes(db: Session, listings: list[WasteListing]) -> dict[int, str]:
    ids = {listing.category_id for listing in listings}
    if not ids:
        return {}
    rows = db.execute(
        select(WasteCategory.id, WasteCategory.code).where(WasteCategory.id.in_(ids))
    ).all()
    return {row[0]: row[1] for row in rows}


def _offer_counts(db: Session, listing_ids: list[int]) -> dict[int, int]:
    if not listing_ids:
        return {}
    rows = db.execute(
        select(PurchaseOffer.listing_id, func.count(PurchaseOffer.id))
        .where(PurchaseOffer.listing_id.in_(listing_ids))
        .group_by(PurchaseOffer.listing_id)
    ).all()
    return {row[0]: int(row[1]) for row in rows}


def _category_or_422(db: Session, category_id: int) -> WasteCategory:
    category = db.get(WasteCategory, category_id)
    if category is None:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Identifiant de catégorie de déchet inconnu : {category_id}. Voir GET /categories.",
            code=ErrorCode.UNKNOWN_CATEGORY,
            en=f"Unknown waste category id: {category_id}. See GET /categories.",
        )
    return category


def _parse_near(near: str | None) -> tuple[float, float] | None:
    """Parse `near=lat,lng` into a pair of floats."""
    if not near:
        return None
    parts = near.split(",")
    try:
        if len(parts) != 2:
            raise ValueError
        lat, lng = float(parts[0]), float(parts[1])
    except ValueError:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "near doit valoir 'lat,lng', par exemple near=34.85,5.73",
            code=ErrorCode.VALIDATION_ERROR,
            en="near must be 'lat,lng', for example near=34.85,5.73",
        ) from None
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "near sort de la plage valide de latitude / longitude",
            code=ErrorCode.VALIDATION_ERROR,
            en="near is outside the valid latitude / longitude range",
        )
    return lat, lng


# --------------------------------------------------------------------------- #
# POST /ai/classify-waste (IA-1)
# --------------------------------------------------------------------------- #
@ai_router.post("/classify-waste", response_model=AiResultOut)
async def classify_waste(
    image: UploadFile = File(..., description="Waste photo, 5 MB maximum, JPEG/PNG/WebP"),
    supplier: User = Depends(require_role(UserRole.farmer)),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> AiResultOut:
    """Suggest a category from a photo (RF-F2).

    Answers 200 even when the model is unavailable: the result then carries
    `needs_verification: true` and the farmer enters the category by hand
    (CA-3). Only the file itself can be refused, with 413 or 415.
    """
    data = await image.read(storage.MAX_IMAGE_BYTES + 1)
    try:
        storage.check_image(data, image.content_type)
    except ValueError as exc:
        if str(exc) == "too_large":
            raise ApiError(
                status.HTTP_413_CONTENT_TOO_LARGE,
                f"La photo ne doit pas dépasser {storage.MAX_IMAGE_BYTES // (1024 * 1024)} Mo",
                code=ErrorCode.FILE_TOO_LARGE,
                en=f"The photo must not exceed {storage.MAX_IMAGE_BYTES // (1024 * 1024)} MB",
            ) from None
        raise ApiError(
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            "La photo doit être une image JPEG, PNG ou WebP",
            code=ErrorCode.UNSUPPORTED_MEDIA_TYPE,
            en="The photo must be a JPEG, PNG or WebP image",
        ) from None

    codes = list(db.execute(select(WasteCategory.code)).scalars())
    result = vision.classify_waste(data, image.content_type or "image/jpeg", codes, lang)
    return AiResultOut.model_validate(result)


# --------------------------------------------------------------------------- #
# POST /waste
# --------------------------------------------------------------------------- #
@router.post("", response_model=ListingOut, status_code=status.HTTP_201_CREATED)
async def publish_listing(
    category_id: int = Form(..., description="Category confirmed by the farmer"),
    quantity_kg: float = Form(..., gt=0, description="Quantity in kg"),
    price_per_kg_dzd: float = Form(..., ge=0, description="Asking price in DZD per kg"),
    disposal_method: DisposalMethod = Form(
        ..., description="What would have happened to this waste (RF-F7)"
    ),
    wilaya: str | None = Form(default=None, description="Wilaya name, as in GET /wilayas"),
    lat: float | None = Form(default=None, ge=-90, le=90),
    lng: float | None = Form(default=None, ge=-180, le=180),
    available_from: dt.date | None = Form(default=None),
    description: str | None = Form(default=None, max_length=2000),
    image: UploadFile | None = File(default=None, description="Photo, 5 MB maximum"),
    ai_result: str | None = Form(default=None, description="JSON of the AI result (SRS 10.11)"),
    supplier: User = Depends(require_role(UserRole.farmer)),
    db: Session = Depends(get_db),
) -> ListingOut:
    """Publish a waste listing (RF-F1).

    The farmer's `category_id` is authoritative; `ai_result` is kept as
    evidence of what the photo suggested. `needs_verification` is recomputed
    here rather than trusted from the request: a low confidence, visible
    contamination, a category the AI did not suggest, or a photo that was never
    classified all raise it.
    """
    category = _category_or_422(db, category_id)
    target_wilaya = resolve_wilaya(db, wilaya)
    parsed_ai = _parse_ai_result(ai_result)

    image_key: str | None = None
    if image is not None and image.filename:
        data = await image.read(storage.MAX_IMAGE_BYTES + 1)
        try:
            storage.check_image(data, image.content_type)
        except ValueError as exc:
            if str(exc) == "too_large":
                raise ApiError(
                    status.HTTP_413_CONTENT_TOO_LARGE,
                    f"La photo ne doit pas dépasser {storage.MAX_IMAGE_BYTES // (1024 * 1024)} Mo",
                    code=ErrorCode.FILE_TOO_LARGE,
                    en=f"The photo must not exceed {storage.MAX_IMAGE_BYTES // (1024 * 1024)} MB",
                ) from None
            raise ApiError(
                status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                "La photo doit être une image JPEG, PNG ou WebP",
                code=ErrorCode.UNSUPPORTED_MEDIA_TYPE,
                en="The photo must be a JPEG, PNG or WebP image",
            ) from None
        object_name = storage.safe_object_name(image.filename, "photo.jpg")
        try:
            image_key = storage.upload(
                IMAGE_BUCKET,
                f"{supplier.id}/{dt.datetime.now(dt.timezone.utc):%Y%m%d%H%M%S}-{object_name}",
                data,
                image.content_type or "image/jpeg",
            )
        except storage.StorageError as exc:
            raise ApiError(
                status.HTTP_500_INTERNAL_SERVER_ERROR,
                f"Impossible d'enregistrer la photo : {exc}",
                code=ErrorCode.SERVER_ERROR,
                en=f"Could not save the photo: {exc}",
            ) from exc

    contamination, needs_verification = _verification_flags(
        parsed_ai, category.code, has_image=image_key is not None
    )

    listing = WasteListing(
        supplier_user_id=supplier.id,
        category_id=category.id,
        quantity_kg=quantity_kg,
        price_per_kg_dzd=price_per_kg_dzd,
        wilaya_id=target_wilaya.id if target_wilaya else supplier.wilaya_id,
        lat=lat if lat is not None else supplier.lat,
        lng=lng if lng is not None else supplier.lng,
        available_from=available_from,
        description=description.strip() if description else None,
        disposal_method=disposal_method,
        status=ListingStatus.open,
        image_path=image_key,
        ai_result=parsed_ai,
        contamination_visible=contamination,
        needs_verification=needs_verification,
    )
    db.add(listing)
    db.commit()
    db.refresh(listing)
    return listing_out(
        listing, category_code=category.code, offers_count=0, with_image_url=True
    )


def _parse_ai_result(raw: str | None) -> dict[str, Any] | None:
    """Parse the `ai_result` form field, or 422 when it is not an object."""
    if raw is None or not raw.strip():
        return None
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "ai_result doit être l'objet JSON renvoyé par POST /ai/classify-waste",
            code=ErrorCode.VALIDATION_ERROR,
            en="ai_result must be the JSON object returned by POST /ai/classify-waste",
        ) from None
    if not isinstance(payload, dict):
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "ai_result doit être un objet JSON",
            code=ErrorCode.VALIDATION_ERROR,
            en="ai_result must be a JSON object",
        )
    return payload


def _verification_flags(
    ai_result: dict[str, Any] | None, category_code: str, *, has_image: bool
) -> tuple[bool, bool]:
    """Recompute `(contamination_visible, needs_verification)` server-side.

    A client could send `needs_verification: false`; the flag is derived here
    from the confidence, the contamination and whether the farmer's category
    is the one the photo suggested (IA-1 safeguards).
    """
    if ai_result is None:
        # No AI claim at all. A photo that was never classified still needs a look.
        return False, has_image

    contamination = bool(ai_result.get("contamination_visible", False))
    try:
        confidence = float(ai_result.get("confidence", 0.0))
    except (TypeError, ValueError):
        confidence = 0.0
    suggested = ai_result.get("category_code")
    corrected_by_farmer = bool(suggested) and str(suggested) != category_code

    needs_verification = (
        bool(ai_result.get("needs_verification", False))
        or confidence < vision.CONFIDENCE_THRESHOLD
        or contamination
        or corrected_by_farmer
    )
    return contamination, needs_verification


# --------------------------------------------------------------------------- #
# GET /waste
# --------------------------------------------------------------------------- #
@router.get("", response_model=Page[ListingOut])
def search_listings(
    params: PageParams = Depends(),
    category: str | None = Query(default=None, description="Waste category code"),
    wilaya: str | None = Query(default=None, description="Wilaya name or code"),
    min_qty: float | None = Query(default=None, gt=0, description="Minimum quantity in kg"),
    near: str | None = Query(default=None, description="'lat,lng' to search around"),
    radius_km: float | None = Query(default=None, gt=0, description="Used with near"),
    listing_status: ListingStatus | None = Query(default=ListingStatus.open, alias="status"),
    current_user: User = Depends(require_role(UserRole.company, UserRole.admin)),
    db: Session = Depends(get_db),
) -> Page:
    """Search listings (RF-E2), newest first.

    `near` + `radius_km` filter on the great-circle distance. The rows are
    pre-filtered in SQL with a bounding box, then measured exactly in Python:
    SQLite has no trigonometry, and the same code must run on both databases.
    """
    stmt = select(WasteListing)
    if listing_status is not None:
        stmt = stmt.where(WasteListing.status == listing_status)
    if category is not None:
        stmt = stmt.join(
            WasteCategory, WasteCategory.id == WasteListing.category_id
        ).where(WasteCategory.code == category)
    if wilaya is not None:
        target = resolve_wilaya(db, wilaya)
        stmt = stmt.where(WasteListing.wilaya_id == (target.id if target else None))
    if min_qty is not None:
        stmt = stmt.where(WasteListing.quantity_kg >= min_qty)

    centre = _parse_near(near)
    if centre is not None:
        radius = radius_km or DEFAULT_SEARCH_RADIUS_KM
        lat, lng = centre
        # Bounding box first: 1 degree of latitude is about 111 km.
        delta_lat = radius / 111.0
        cos_lat = max(0.01, math.cos(math.radians(lat)))
        delta_lng = radius / (111.0 * cos_lat)
        stmt = stmt.where(
            WasteListing.lat.is_not(None),
            WasteListing.lng.is_not(None),
            WasteListing.lat.between(lat - delta_lat, lat + delta_lat),
            WasteListing.lng.between(lng - delta_lng, lng + delta_lng),
        )

    rows = list(db.execute(stmt.order_by(WasteListing.id.desc())).scalars())
    if centre is not None:
        radius = radius_km or DEFAULT_SEARCH_RADIUS_KM
        lat, lng = centre
        rows = [
            listing
            for listing in rows
            if haversine_km(lat, lng, listing.lat, listing.lng) <= radius
        ]

    total = len(rows)
    window = rows[params.offset : params.offset + params.limit]
    codes = _category_codes(db, window)
    return Page(
        items=[listing_out(listing, category_code=codes.get(listing.category_id)) for listing in window],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get("/mine", response_model=Page[ListingOut])
def my_listings(
    params: PageParams = Depends(),
    listing_status: ListingStatus | None = Query(default=None, alias="status"),
    supplier: User = Depends(require_role(UserRole.farmer)),
    db: Session = Depends(get_db),
) -> Page:
    """The farmer's own listings with their number of offers (RF-F3)."""
    stmt = select(WasteListing).where(WasteListing.supplier_user_id == supplier.id)
    if listing_status is not None:
        stmt = stmt.where(WasteListing.status == listing_status)

    rows = list(db.execute(stmt.order_by(WasteListing.id.desc())).scalars())
    total = len(rows)
    window = rows[params.offset : params.offset + params.limit]
    codes = _category_codes(db, window)
    counts = _offer_counts(db, [listing.id for listing in window])
    return Page(
        items=[
            listing_out(
                listing,
                category_code=codes.get(listing.category_id),
                offers_count=counts.get(listing.id, 0),
            )
            for listing in window
        ],
        total=total,
        page=params.page,
        page_size=params.page_size,
    )


@router.get("/{listing_id}", response_model=ListingOut)
def get_listing(
    listing_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ListingOut:
    """One listing, for its owner, any company or an admin."""
    listing = db.get(WasteListing, listing_id)
    if listing is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Annonce introuvable", code=ErrorCode.NOT_FOUND,
            en="Listing not found",
        )

    is_owner = listing.supplier_user_id == current_user.id
    if not (is_owner or current_user.role in (UserRole.company, UserRole.admin)):
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Cette annonce appartient à un autre agriculteur",
            code=ErrorCode.FORBIDDEN,
            en="This listing belongs to another farmer",
        )

    category = db.get(WasteCategory, listing.category_id)
    counts = _offer_counts(db, [listing.id])
    return listing_out(
        listing,
        category_code=category.code if category else None,
        offers_count=counts.get(listing.id, 0),
        with_image_url=True,
    )


@router.patch("/{listing_id}", response_model=ListingOut)
def update_listing(
    listing_id: int,
    payload: ListingUpdateIn,
    supplier: User = Depends(require_role(UserRole.farmer)),
    db: Session = Depends(get_db),
) -> ListingOut:
    """Edit or close an own listing (RF-F3). Refused once reserved."""
    listing = db.get(WasteListing, listing_id)
    if listing is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND, "Annonce introuvable", code=ErrorCode.NOT_FOUND,
            en="Listing not found",
        )
    if listing.supplier_user_id != supplier.id:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Cette annonce appartient à un autre agriculteur",
            code=ErrorCode.FORBIDDEN,
            en="This listing belongs to another farmer",
        )
    if listing.status is not ListingStatus.open:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            f"Une annonce au statut '{listing.status.value}' n'est plus modifiable",
            code=CODE_LISTING_RESERVED,
            en=f"A listing with status '{listing.status.value}' can no longer be edited",
        )

    changes = payload.model_dump(exclude_unset=True)
    new_status = changes.pop("status", None)
    if new_status is not None:
        if new_status is not ListingStatus.closed:
            raise ApiError(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                "Seul status='closed' peut être posé ici ; les autres statuts suivent les offres",
                code=ErrorCode.VALIDATION_ERROR,
                en="Only status='closed' can be set here; the other statuses follow the offers",
            )
        listing.status = ListingStatus.closed

    for field_name, value in changes.items():
        if field_name == "description" and value is not None:
            value = value.strip()
        setattr(listing, field_name, value)

    db.commit()
    db.refresh(listing)
    category = db.get(WasteCategory, listing.category_id)
    return listing_out(
        listing,
        category_code=category.code if category else None,
        offers_count=_offer_counts(db, [listing.id]).get(listing.id, 0),
        with_image_url=True,
    )
