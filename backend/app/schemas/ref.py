"""Pydantic schemas for reference data."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class WilayaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name_fr: str
    name_ar: str
    lat: float
    lng: float


class WasteCategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name_fr: str
    typical_cn_min: float | None = None
    typical_cn_max: float | None = None
    source_ref: str | None = None
