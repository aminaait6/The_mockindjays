"""Authentication endpoints: register, login, me (SRS v2.0 section 10.2)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_user
from app.core.enums import UserRole
from app.core.errors import ApiError, ErrorCode
from app.core.security import check_password, create_access_token, hash_password
from app.db.session import get_db
from app.models.core import CompanyProfile, User
from app.schemas.auth import (
    RegisteredUser,
    TokenResponse,
    UserLogin,
    UserOut,
    UserRegister,
    UserUpdate,
)
from app.services.reference import resolve_wilaya, validate_category_codes

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=RegisteredUser, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)) -> RegisteredUser:
    """Create a supplier, company or buyer account.

    A `company` role must come with the `company` object (RF-E1); the other
    roles must not. Admin accounts are rejected by the schema (RF-T1).
    """
    email = payload.email.lower().strip()

    if db.execute(select(User.id).where(User.email == email)).first() is not None:
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "An account already exists with this email",
            code=ErrorCode.EMAIL_EXISTS,
        )

    if payload.role is UserRole.company and payload.company is None:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "A company account requires the 'company' object (name, accepted_categories, "
            "min_qty_kg, max_distance_km, capacity_kg_month)",
            code=ErrorCode.COMPANY_PROFILE_REQUIRED,
        )
    if payload.role is not UserRole.company and payload.company is not None:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"The 'company' object is only accepted for role=company, not role={payload.role.value}",
            code=ErrorCode.COMPANY_PROFILE_NOT_ALLOWED,
        )

    wilaya = resolve_wilaya(db, payload.wilaya)

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        role=payload.role,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        wilaya_id=wilaya.id if wilaya else None,
        lat=payload.lat,
        lng=payload.lng,
    )

    if payload.company is not None:
        validate_category_codes(db, payload.company.accepted_categories)
        user.company = CompanyProfile(
            name=payload.company.name.strip(),
            accepted_categories=payload.company.accepted_categories,
            min_qty_kg=payload.company.min_qty_kg,
            max_distance_km=payload.company.max_distance_km,
            capacity_kg_month=payload.company.capacity_kg_month,
        )

    db.add(user)
    db.commit()
    db.refresh(user)

    return RegisteredUser(id=user.id, email=user.email, role=user.role)


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> TokenResponse:
    """Exchange email + password for a bearer token."""
    email = payload.email.lower().strip()
    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()

    if user is None or not check_password(payload.password, user.password_hash):
        raise ApiError(
            status.HTTP_401_UNAUTHORIZED,
            "Incorrect email or password",
            code=ErrorCode.INVALID_CREDENTIALS,
        )
    if not user.is_active:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "This account is suspended",
            code=ErrorCode.ACCOUNT_SUSPENDED,
        )

    token = create_access_token(subject=str(user.id), role=user.role.value)
    return TokenResponse(
        access_token=token,
        expires_in=settings.JWT_EXPIRE_HOURS * 3600,
        role=user.role,
    )


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)) -> UserOut:
    """Profile of the authenticated user, with its company profile if any."""
    return UserOut.from_user(current_user)


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    """Update own contact details and map position. Omitted fields are kept."""
    changes = payload.model_dump(exclude_unset=True)

    if "wilaya" in changes:
        wilaya = resolve_wilaya(db, changes.pop("wilaya"))
        current_user.wilaya_id = wilaya.id if wilaya else None
    if "full_name" in changes and changes["full_name"] is not None:
        changes["full_name"] = changes["full_name"].strip()

    for field, value in changes.items():
        setattr(current_user, field, value)

    db.commit()
    db.refresh(current_user)
    return UserOut.from_user(current_user)
