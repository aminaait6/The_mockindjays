"""Pydantic schemas for reference data (SRS v2.0 section 10.2).

Every row carries `source` and `verified`: business rule 13.10 requires any
reference value without a source to be presented as indicative.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class WilayaOut(BaseModel):
    """GET /wilayas -> `{code, name, lat, lng}` plus the Arabic name for the AR UI."""

    model_config = ConfigDict(from_attributes=True)

    code: int = Field(validation_alias="id", description="Official wilaya code (1..69)")
    name: str = Field(validation_alias="name_fr")
    name_ar: str
    lat: float
    lng: float
    source: str | None = None
    verified: bool = False


class WasteCategoryOut(BaseModel):
    """GET /categories -> `{id, code, name_ar, name_fr, verified}` plus C/N references."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name_fr: str
    name_ar: str
    typical_cn_min: float | None = Field(
        default=None, description="Indicative C/N lower bound; unusable while verified is false"
    )
    typical_cn_max: float | None = None
    typical_moisture_pct: float | None = None
    source: str | None = None
    verified: bool = False


class CropOut(BaseModel):
    """GET /crops -> target crops of the fertilization advisor (RF-A1)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name_fr: str
    name_ar: str
    source: str | None = None
    verified: bool = False
