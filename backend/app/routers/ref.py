"""Reference data endpoints (SRS v2.0 section 10.2), for any logged-in user.

Three flat collections, mounted directly under /api/v1: GET /categories,
GET /crops, GET /wilayas. Not paginated: these lists are short and the frontend
forms load them whole.

Every row carries `source` and `verified`. A row with `verified: false` must be
shown as indicative (business rule 13.10) — the API never hides such a value,
but it never claims it either.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.core import Crop, WasteCategory, Wilaya
from app.schemas.ref import CropOut, WasteCategoryOut, WilayaOut

router = APIRouter(tags=["reference"], dependencies=[Depends(get_current_user)])


@router.get("/categories", response_model=list[WasteCategoryOut])
def list_categories(db: Session = Depends(get_db)) -> list[WasteCategory]:
    """Waste categories, ordered by code."""
    return list(db.execute(select(WasteCategory).order_by(WasteCategory.code)).scalars())


@router.get("/crops", response_model=list[CropOut])
def list_crops(db: Session = Depends(get_db)) -> list[Crop]:
    """Target crops of the fertilization advisor (RF-A1), ordered by code."""
    return list(db.execute(select(Crop).order_by(Crop.code)).scalars())


@router.get("/wilayas", response_model=list[WilayaOut])
def list_wilayas(db: Session = Depends(get_db)) -> list[Wilaya]:
    """Algerian wilayas, ordered by official code."""
    return list(db.execute(select(Wilaya).order_by(Wilaya.id)).scalars())
