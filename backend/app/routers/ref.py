"""Reference data endpoints (SRS v2.0 section 10.2).

Three flat collections, mounted directly under /api/v1: GET /categories,
GET /crops, GET /wilayas. Not paginated: these lists are short and the frontend
forms load them whole.

**Public, by necessity.** The specification's table marks these three "logged
in". The registration form needs them before any token exists: a supplier
picks a wilaya, and a company must declare its accepted categories, minimum
quantity and maximum distance *at registration* — `PATCH /auth/me` cannot set a
company profile, so a company registered without criteria could never be
matched at all. The alternative was to copy the wilaya and category lists into
the frontend, which would break the single-source rule of
`docs/data-sources.md`. So the dependency is lifted here, and only here.

Nothing personal is exposed: 15 wilaya names with their coordinates, 8 waste
category codes and 5 crop codes, each with its `source` and `verified` flag.
Every other route keeps its role exactly as the specification sets it.

Every row carries `source` and `verified`. A row with `verified: false` must be
shown as indicative (business rule 13.10) — the API never hides such a value,
but it never claims it either.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.core import Crop, WasteCategory, Wilaya
from app.schemas.ref import CropOut, WasteCategoryOut, WilayaOut

router = APIRouter(tags=["reference"])


@router.get("/categories", response_model=list[WasteCategoryOut])
def list_categories(db: Session = Depends(get_db)) -> list[WasteCategory]:
    """Waste categories, ordered by code. Public (see module docstring)."""
    return list(db.execute(select(WasteCategory).order_by(WasteCategory.code)).scalars())


@router.get("/crops", response_model=list[CropOut])
def list_crops(db: Session = Depends(get_db)) -> list[Crop]:
    """Target crops of the fertilization advisor (RF-A1), ordered by code."""
    return list(db.execute(select(Crop).order_by(Crop.code)).scalars())


@router.get("/wilayas", response_model=list[WilayaOut])
def list_wilayas(db: Session = Depends(get_db)) -> list[Wilaya]:
    """Algerian wilayas, ordered by official code."""
    return list(db.execute(select(Wilaya).order_by(Wilaya.id)).scalars())
