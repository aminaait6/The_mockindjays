"""Shared FastAPI dependencies: current user, role guard and request language."""

from __future__ import annotations

import uuid
from typing import Annotated

import jwt
from fastapi import Depends, Header, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import UserRole
from app.core.errors import ApiError, ErrorCode
from app.core.i18n import Lang, language_from_header
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.core import CompanyProfile, User

bearer_scheme = HTTPBearer(auto_error=False)


def _credentials_error() -> ApiError:
    """401 in the SRS error shape, with the WWW-Authenticate header."""
    return ApiError(
        status.HTTP_401_UNAUTHORIZED,
        "Vous n'êtes pas connecté, ou votre session a expiré",
        code=ErrorCode.TOKEN_INVALID,
        headers={"WWW-Authenticate": "Bearer"},
        en="You are not signed in, or your session has expired",
    )


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)] = None,
    db: Session = Depends(get_db),
) -> User:
    """Resolve the User behind the `Authorization: Bearer <token>` header."""
    if credentials is None or not credentials.credentials:
        raise _credentials_error()

    try:
        payload = decode_access_token(credentials.credentials)
    except jwt.PyJWTError:
        raise _credentials_error() from None

    subject = payload.get("sub")
    if not subject:
        raise _credentials_error()

    try:
        user_id = uuid.UUID(str(subject))
    except ValueError:
        raise _credentials_error() from None

    user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
    if user is None:
        raise _credentials_error()
    if not user.is_active:
        raise ApiError(
            status.HTTP_403_FORBIDDEN,
            "Ce compte est suspendu",
            code=ErrorCode.ACCOUNT_SUSPENDED,
            en="This account is suspended",
        )
    return user


def require_role(*roles: UserRole | str):
    """Dependency factory: allow only users whose role is in `roles` (RF-T2).

    Usage:
        @router.get("/waste/mine", dependencies=[Depends(require_role(UserRole.farmer))])
    """
    allowed = {r.value if isinstance(r, UserRole) else str(r) for r in roles}

    def _guard(current_user: User = Depends(get_current_user)) -> User:
        if str(current_user.role.value) not in allowed:
            raise ApiError(
                status.HTTP_403_FORBIDDEN,
                f"Réservé au(x) rôle(s) : {', '.join(sorted(allowed))}",
                code=ErrorCode.ROLE_NOT_ALLOWED,
                en=f"Restricted to role(s): {', '.join(sorted(allowed))}",
            )
        return current_user

    return _guard


def require_company_profile(
    current_user: User = Depends(require_role(UserRole.company)),
) -> CompanyProfile:
    """The caller's company profile, for routes that need its matching criteria.

    GET /matches answers 404 when the company has no profile (SRS 10.4); this
    dependency raises that error once instead of in every route.
    """
    if current_user.company is None:
        raise ApiError(
            status.HTTP_404_NOT_FOUND,
            "Aucun profil d'entreprise pour ce compte",
            code=ErrorCode.COMPANY_PROFILE_MISSING,
            en="No company profile on this account",
        )
    return current_user.company


def request_language(
    accept_language: Annotated[str | None, Header(alias="Accept-Language")] = None,
) -> Lang:
    """The language this request's user-facing strings should be written in.

    The frontend sends `Accept-Language` on every call. A request without the
    header, or one asking for a language the API does not have, gets French.
    """
    return language_from_header(accept_language)


#: Inject with `lang: RequestLang`.
RequestLang = Annotated[Lang, Depends(request_language)]
