"""Reference data endpoints (read-only lookups used by the frontend forms)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.core import WasteCategory, Wilaya
from app.schemas.ref import WasteCategoryOut, WilayaOut

router = APIRouter(prefix="/ref", tags=["reference"])


@router.get("/wilayas", response_model=list[WilayaOut])
def list_wilayas(db: Session = Depends(get_db)) -> list[Wilaya]:
    """All Algerian wilayas, ordered by official code."""
    return list(db.execute(select(Wilaya).order_by(Wilaya.id)).scalars())


@router.get("/waste-categories", response_model=list[WasteCategoryOut])
def list_waste_categories(db: Session = Depends(get_db)) -> list[WasteCategory]:
    """All waste categories, ordered by French name."""
    return list(db.execute(select(WasteCategory).order_by(WasteCategory.name_fr)).scalars())
