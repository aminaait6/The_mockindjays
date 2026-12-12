"""Reference-data lookups shared by every router.

A wilaya arrives on the wire as its name ("Biskra", SRS 10.2 and 10.10) and a
waste category as its code ("date_palm_residue"). Both are resolved here so
every endpoint answers the same 422 with the same machine code.
"""

from __future__ import annotations

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError, ErrorCode
from app.models.core import Crop, WasteCategory, Wilaya


def resolve_wilaya(db: Session, value: str | int | None) -> Wilaya | None:
    """Find a wilaya by name (case-insensitive) or by official code.

    Args:
        db: Open session.
        value: Wilaya name as in GET /wilayas, or its code as int or string.
            `None` or blank returns `None` (the field is optional).

    Returns:
        The matching `Wilaya`, or `None` when `value` is empty.

    Raises:
        ApiError: 422 UNKNOWN_WILAYA when `value` matches no seeded wilaya.
    """
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None

    if text.isdigit():
        wilaya = db.get(Wilaya, int(text))
        if wilaya is not None:
            return wilaya
    else:
        wilaya = db.execute(
            select(Wilaya).where(func.lower(Wilaya.name_fr) == text.lower())
        ).scalar_one_or_none()
        if wilaya is None:
            wilaya = db.execute(select(Wilaya).where(Wilaya.name_ar == text)).scalar_one_or_none()
        if wilaya is not None:
            return wilaya

    raise ApiError(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        f"Wilaya inconnue : {text}. Utilisez un nom ou un code de GET /wilayas.",
        code=ErrorCode.UNKNOWN_WILAYA,
        en=f"Unknown wilaya: {text}. Use a name or a code from GET /wilayas.",
    )


def validate_category_codes(db: Session, codes: list[str]) -> list[str]:
    """Check every waste category code exists, and return them unchanged.

    Raises:
        ApiError: 422 UNKNOWN_CATEGORY listing the codes that do not exist.
    """
    if not codes:
        return []
    known = set(
        db.execute(select(WasteCategory.code).where(WasteCategory.code.in_(codes))).scalars()
    )
    missing = [code for code in codes if code not in known]
    if missing:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Code(s) de catégorie de déchet inconnu(s) : {', '.join(missing)}. Voir GET /categories.",
            code=ErrorCode.UNKNOWN_CATEGORY,
            en=f"Unknown waste category code(s): {', '.join(missing)}. See GET /categories.",
        )
    return codes


def get_crop_or_422(db: Session, code: str) -> Crop:
    """Resolve a crop code from GET /crops (used by the advisor, RF-A1).

    Raises:
        ApiError: 422 UNKNOWN_CROP when the code does not exist.
    """
    crop = db.execute(
        select(Crop).where(func.lower(Crop.code) == code.strip().lower())
    ).scalar_one_or_none()
    if crop is None:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Code de culture inconnu : {code}. Voir GET /crops.",
            code=ErrorCode.UNKNOWN_CROP,
            en=f"Unknown crop code: {code}. See GET /crops.",
        )
    return crop
