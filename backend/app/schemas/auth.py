"""Pydantic schemas for authentication and accounts (SRS v2.0 section 10.2)."""

from __future__ import annotations

import datetime as dt
import uuid
from typing import TYPE_CHECKING

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.enums import SELF_SERVICE_ROLES, UserRole

if TYPE_CHECKING:  # pragma: no cover - typing only
    from app.models.core import CompanyProfile, User


def _clean_category_codes(codes: list[str]) -> list[str]:
    """Strip and de-duplicate category codes, keeping the order given."""
    seen: list[str] = []
    for code in codes:
        cleaned = code.strip()
        if cleaned and cleaned not in seen:
            seen.append(cleaned)
    return seen


class CompanyProfileIn(BaseModel):
    """`company` object of POST /auth/register, required when role=company.

    Only the legal name is required. The matching criteria are optional here
    and set afterwards with PATCH /auth/me/company: asking a company for its
    accepted categories, its radius and its minimum quantity before it has
    seen a single listing was the longest step of the sign-up, and the
    answers were guesses. The company signs up, looks around, then says what
    it wants. Until it does, GET /matches answers 409 and says so.
    """

    name: str = Field(
        min_length=2, max_length=160, description="Legal name of the company"
    )
    accepted_categories: list[str] = Field(
        default_factory=list,
        description="Waste category codes from GET /categories, e.g. ['date_palm_residue']",
    )
    min_qty_kg: float | None = Field(
        default=None, ge=0, description="Minimum quantity worth collecting, in kg"
    )
    max_distance_km: float | None = Field(
        default=None, gt=0, description="Collection radius, in km"
    )
    capacity_kg_month: float | None = Field(
        default=None, gt=0, description="Processing capacity, in kg per month"
    )

    @field_validator("accepted_categories")
    @classmethod
    def _strip_and_dedupe(cls, codes: list[str]) -> list[str]:
        return _clean_category_codes(codes)


class CompanyProfileUpdate(BaseModel):
    """PATCH /auth/me/company: the criteria, filled in after sign-up.

    Every field is optional and an omitted field is left alone, so the
    onboarding form can be answered in one go or a piece at a time.
    """

    name: str | None = Field(default=None, min_length=2, max_length=160)
    accepted_categories: list[str] | None = Field(
        default=None, description="Waste category codes from GET /categories"
    )
    min_qty_kg: float | None = Field(default=None, ge=0)
    max_distance_km: float | None = Field(default=None, gt=0)
    capacity_kg_month: float | None = Field(default=None, gt=0)

    @field_validator("accepted_categories")
    @classmethod
    def _strip_and_dedupe(cls, codes: list[str] | None) -> list[str] | None:
        return None if codes is None else _clean_category_codes(codes)


class CompanyProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    accepted_categories: list[str]
    min_qty_kg: float | None = None
    max_distance_km: float | None = None
    capacity_kg_month: float | None = None
    criteria_complete: bool = Field(
        default=False,
        description=(
            "True once the matcher has everything it needs: at least one accepted "
            "category, a minimum quantity and a radius. The frontend sends a company "
            "whose criteria are incomplete to its onboarding form."
        ),
    )

    @classmethod
    def from_profile(cls, profile: CompanyProfile) -> CompanyProfileOut:
        """Build the response and compute `criteria_complete` in one place."""
        return cls(
            name=profile.name,
            accepted_categories=list(profile.accepted_categories or []),
            min_qty_kg=profile.min_qty_kg,
            max_distance_km=profile.max_distance_km,
            capacity_kg_month=profile.capacity_kg_month,
            criteria_complete=bool(
                profile.accepted_categories
                and profile.min_qty_kg is not None
                and profile.max_distance_km is not None
            ),
        )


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
            raise ValueError(
                f"le rôle doit être l'un de : {allowed} "
                "(les comptes administrateur sont créés par un administrateur)"
            )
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
            raise ValueError("full_name ne peut pas être vidé")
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
            company=CompanyProfileOut.from_profile(user.company) if user.company else None,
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
