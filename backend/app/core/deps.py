"""Shared FastAPI dependencies: current user and role guard."""

from __future__ import annotations

import uuid
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.core import User

bearer_scheme = HTTPBearer(auto_error=False)

_CREDENTIALS_ERROR = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Identifiants invalides ou token expire",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)] = None,
    db: Session = Depends(get_db),
) -> User:
    """Resolve the User behind the `Authorization: Bearer <token>` header."""
    if credentials is None or not credentials.credentials:
        raise _CREDENTIALS_ERROR

    try:
        payload = decode_access_token(credentials.credentials)
    except jwt.PyJWTError:
        raise _CREDENTIALS_ERROR from None

    subject = payload.get("sub")
    if not subject:
        raise _CREDENTIALS_ERROR

    try:
        user_id = uuid.UUID(str(subject))
    except ValueError:
        raise _CREDENTIALS_ERROR from None

    user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
    if user is None:
        raise _CREDENTIALS_ERROR
    return user


def require_role(*roles: str):
    """Dependency factory: allow only users whose role is in `roles`.

    Usage:
        @router.get("/mes-dechets", dependencies=[Depends(require_role("supplier"))])
    """
    allowed = {r.value if hasattr(r, "value") else str(r) for r in roles}

    def _guard(current_user: User = Depends(get_current_user)) -> User:
        user_role = current_user.role.value if hasattr(current_user.role, "value") else str(current_user.role)
        if user_role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Acces reserve aux roles: {', '.join(sorted(allowed))}",
            )
        return current_user

    return _guard
