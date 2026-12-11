"""Pydantic schemas for authentication and accounts (SRS v2.0 section 10.2)."""

from __future__ import annotations

import datetime as dt
import uuid
from typing import TYPE_CHECKING

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.enums import SELF_SERVICE_ROLES, UserRole

if TYPE_CHECKING:  # pragma: no cover - typing only
    from app.models.core import User


class CompanyProfileIn(BaseModel):
    """`company` object of POST /auth/register, required when role=company (RF-E1)."""

    name: str = Field(min_length=2, max_length=160)
    accepted_categories: list[str] = Field(
        min_length=1,
        description="Waste category codes from GET /categories, e.g. ['date_palm_residue']",
    )
    min_qty_kg: float = Field(ge=0, description="Minimum quantity worth collecting, in kg")
    max_distance_km: float = Field(gt=0, description="Collection radius, in km")
    capacity_kg_month: float = Field(gt=0, description="Processing capacity, in kg per month")

    @field_validator("accepted_categories")
    @classmethod
    def _strip_and_dedupe(cls, codes: list[str]) -> list[str]:
        seen: list[str] = []
        for code in codes:
            cleaned = code.strip()
            if cleaned and cleaned not in seen:
                seen.append(cleaned)
        if not seen:
            raise ValueError("at least one waste category code is required")
        return seen


class CompanyProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    accepted_categories: list[str]
    min_qty_kg: float | None = None
    max_distance_km: float | None = None
    capacity_kg_month: float | None = None


class UserRegister(BaseModel):
    """POST /auth/register. Admin accounts are not self-service (RF-T1)."""

    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    role: UserRole
    full_name: str = Field(min_length=2, max_length=160)
    phone: str | None = Field(default=None, max_length=32)
    # Wilaya name as returned by GET /wilayas (e.g. "Biskra"); the official
    # code ("7") is accepted too. Resolved server-side, 422 when unknown.
    wilaya: str | None = Field(default=None, max_length=80)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    company: CompanyProfileIn | None = None

    @field_validator("role")
    @classmethod
    def _reject_admin(cls, role: UserRole) -> UserRole:
        if role not in SELF_SERVICE_ROLES:
            allowed = ", ".join(sorted(r.value for r in SELF_SERVICE_ROLES))
            raise ValueError(f"role must be one of: {allowed} (admin accounts are created by an admin)")
        return role


class UserUpdate(BaseModel):
    """PATCH /auth/me. Every field optional; omitted fields are left unchanged."""

    full_name: str | None = Field(default=None, min_length=2, max_length=160)
    phone: str | None = Field(default=None, max_length=32)
    wilaya: str | None = Field(default=None, max_length=80)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)

    @field_validator("full_name")
    @classmethod
    def _full_name_not_null(cls, value: str | None) -> str:
        # Reached only when the field is sent; `null` would clear a required column.
        if value is None:
            raise ValueError("full_name cannot be null")
        return value


class UserOut(BaseModel):
    """The `user` payload of GET and PATCH /auth/me."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    role: UserRole
    full_name: str
    phone: str | None = None
    wilaya: str | None = Field(default=None, description="Wilaya name, as in GET /wilayas")
    wilaya_code: int | None = Field(default=None, description="Official wilaya code (1..69)")
    lat: float | None = None
    lng: float | None = None
    is_active: bool = True
    created_at: dt.datetime
    company: CompanyProfileOut | None = Field(
        default=None, description="Present only for role=company"
    )

    @classmethod
    def from_user(cls, user: User) -> UserOut:
        """Build the response from an ORM `User`, flattening wilaya and company."""
        return cls(
            id=user.id,
            email=user.email,
            role=user.role,
            full_name=user.full_name,
            phone=user.phone,
            wilaya=user.wilaya.name_fr if user.wilaya else None,
            wilaya_code=user.wilaya_id,
            lat=user.lat,
            lng=user.lng,
            is_active=user.is_active,
            created_at=user.created_at,
            company=CompanyProfileOut.model_validate(user.company) if user.company else None,
        )


class RegisteredUser(BaseModel):
    """POST /auth/register response: `201 {id, email, role}` (SRS 10.2)."""

    id: uuid.UUID
    email: EmailStr
    role: UserRole


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    """POST /auth/login response: `{access_token, token_type, expires_in, role}`."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int = Field(description="Token lifetime in seconds")
    role: UserRole
