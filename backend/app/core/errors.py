"""Error contract: every error response is `{"detail": ..., "code": ...}`.

SRS v2.0 section 10.1: `{ "detail": "readable message", "code":
"MACHINE_CODE" }`. `detail` is for the user, `code` is for the frontend.

Raise `ApiError` (never a bare `HTTPException`) so the machine code is explicit:

    raise ApiError(status.HTTP_409_CONFLICT, "Listing already reserved",
                   code=ErrorCode.LISTING_NOT_OPEN)

A plain `HTTPException` raised anywhere (including by FastAPI itself) still
comes out in the right shape: the handlers in `app.main` fall back to
`default_code_for_status()`.
"""

from __future__ import annotations

from typing import Any

from fastapi import HTTPException, status


class ErrorCode:
    """Machine codes returned in the `code` field.

    A plain class of string constants rather than an Enum: routers add a code
    with one line and nothing has to be kept in sync.
    """

    # --- generic, derived from the HTTP status (SRS 10.1 status table) ---
    BAD_REQUEST = "BAD_REQUEST"
    UNAUTHORIZED = "UNAUTHORIZED"
    FORBIDDEN = "FORBIDDEN"
    NOT_FOUND = "NOT_FOUND"
    METHOD_NOT_ALLOWED = "METHOD_NOT_ALLOWED"
    CONFLICT = "CONFLICT"
    FILE_TOO_LARGE = "FILE_TOO_LARGE"
    UNSUPPORTED_MEDIA_TYPE = "UNSUPPORTED_MEDIA_TYPE"
    VALIDATION_ERROR = "VALIDATION_ERROR"
    TOO_MANY_REQUESTS = "TOO_MANY_REQUESTS"
    SERVER_ERROR = "SERVER_ERROR"

    # --- authentication and accounts (SRS 10.2) ---
    EMAIL_EXISTS = "EMAIL_EXISTS"
    INVALID_CREDENTIALS = "INVALID_CREDENTIALS"
    TOKEN_INVALID = "TOKEN_INVALID"
    ROLE_NOT_ALLOWED = "ROLE_NOT_ALLOWED"
    ROLE_NOT_SELF_SERVICE = "ROLE_NOT_SELF_SERVICE"
    COMPANY_PROFILE_REQUIRED = "COMPANY_PROFILE_REQUIRED"
    COMPANY_PROFILE_NOT_ALLOWED = "COMPANY_PROFILE_NOT_ALLOWED"
    COMPANY_PROFILE_MISSING = "COMPANY_PROFILE_MISSING"
    ACCOUNT_SUSPENDED = "ACCOUNT_SUSPENDED"

    # --- reference data (SRS 10.2, 7 "Reference data integrity") ---
    UNKNOWN_WILAYA = "UNKNOWN_WILAYA"
    UNKNOWN_CATEGORY = "UNKNOWN_CATEGORY"
    UNKNOWN_CROP = "UNKNOWN_CROP"


#: HTTP status -> default machine code, for errors raised without one.
_DEFAULT_CODES: dict[int, str] = {
    status.HTTP_400_BAD_REQUEST: ErrorCode.BAD_REQUEST,
    status.HTTP_401_UNAUTHORIZED: ErrorCode.UNAUTHORIZED,
    status.HTTP_403_FORBIDDEN: ErrorCode.FORBIDDEN,
    status.HTTP_404_NOT_FOUND: ErrorCode.NOT_FOUND,
    status.HTTP_405_METHOD_NOT_ALLOWED: ErrorCode.METHOD_NOT_ALLOWED,
    status.HTTP_409_CONFLICT: ErrorCode.CONFLICT,
    status.HTTP_413_CONTENT_TOO_LARGE: ErrorCode.FILE_TOO_LARGE,
    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE: ErrorCode.UNSUPPORTED_MEDIA_TYPE,
    status.HTTP_422_UNPROCESSABLE_CONTENT: ErrorCode.VALIDATION_ERROR,
    status.HTTP_429_TOO_MANY_REQUESTS: ErrorCode.TOO_MANY_REQUESTS,
}


def default_code_for_status(status_code: int) -> str:
    """Machine code to use when an error carries none."""
    if status_code in _DEFAULT_CODES:
        return _DEFAULT_CODES[status_code]
    return ErrorCode.BAD_REQUEST if status_code < 500 else ErrorCode.SERVER_ERROR


class ApiError(HTTPException):
    """`HTTPException` carrying the SRS machine code alongside the message.

    `detail` is French, which is the language the message is written in at the
    point it is raised. `en` is its English twin, used when the request asked
    for English with `Accept-Language`; a site that gives none answers in
    French either way, which is a hole in the copy rather than a failure.
    """

    def __init__(
        self,
        status_code: int,
        detail: str,
        *,
        code: str | None = None,
        en: str | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(status_code=status_code, detail=detail, headers=headers)
        self.code = code or default_code_for_status(status_code)
        self.detail_en = en

    def localised_detail(self, lang: str) -> str:
        """The message in `lang`, or the French one when there is no twin."""
        if lang == "en" and self.detail_en:
            return self.detail_en
        return str(self.detail)


def error_body(detail: Any, code: str) -> dict[str, Any]:
    """The response body every error handler returns."""
    return {"detail": detail, "code": code}
