"""GHALLA API — FastAPI application entrypoint.

Wires the routers, CORS and the error contract of SRS v2.0 section 10.1: every
error response, whoever raised it, comes out as
`{"detail": "readable message", "code": "MACHINE_CODE"}`.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.config import settings
from app.core.errors import ApiError, ErrorCode, default_code_for_status, error_body
from app.core.i18n import language_from_header
from app.db.base import init_db
from app.services import storage
from app.routers import (
    admin,
    assistant,
    auth,
    batches,
    impact,
    lab_tests,
    listings,
    matches,
    offers,
    orders,
    passport,
    products,
    ref,
    soil,
    transactions,
)

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create missing tables on startup (no Alembic in this project)."""
    init_db()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "GHALLA — AI-powered circular resource optimization platform for Algeria. "
        "From agricultural waste to agricultural wealth: waste -> resource -> value -> growth. "
        "Conventions: quantities in kg, prices in DZD per kg, dates ISO 8601, "
        "pagination `?page=&page_size=` returning `{items,total,page,page_size}`, "
        "errors `{detail, code}`."
    ),
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------------------------------- #
# Error contract (SRS 10.1): {"detail": ..., "code": ...} on every error.
# --------------------------------------------------------------------------- #
@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    """Any raised HTTPException / ApiError, plus FastAPI's own 404 and 405.

    An `ApiError` that carries an English twin answers in the language the
    request asked for; everything else answers in the language it was written
    in, which is French.
    """
    code = getattr(exc, "code", None) or default_code_for_status(exc.status_code)
    headers = getattr(exc, "headers", None)
    lang = language_from_header(request.headers.get("accept-language"))
    detail = exc.localised_detail(lang) if isinstance(exc, ApiError) else exc.detail
    return JSONResponse(
        status_code=exc.status_code,
        content=error_body(detail, code),
        headers=headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Body / query validation failures: 422 with a readable `detail`."""
    messages: list[str] = []
    for error in exc.errors():
        location = ".".join(str(part) for part in error.get("loc", ()) if part != "body")
        message = error.get("msg", "invalid value")
        messages.append(f"{location}: {message}" if location else message)
    detail = "; ".join(messages) or "Invalid data"
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content=error_body(detail, ErrorCode.VALIDATION_ERROR),
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Last resort: log the traceback, return a 500 in the agreed shape."""
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=error_body("Internal server error", ErrorCode.SERVER_ERROR),
    )


app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
app.include_router(ref.router, prefix=settings.API_V1_PREFIX)
# Supply side: waste from the field to the factory gate.
app.include_router(listings.router, prefix=settings.API_V1_PREFIX)
app.include_router(listings.ai_router, prefix=settings.API_V1_PREFIX)
app.include_router(offers.router, prefix=settings.API_V1_PREFIX)
app.include_router(matches.router, prefix=settings.API_V1_PREFIX)
app.include_router(transactions.router, prefix=settings.API_V1_PREFIX)
# Market side: production, quality, sale of the finished product.
app.include_router(batches.router, prefix=settings.API_V1_PREFIX)
app.include_router(lab_tests.router, prefix=settings.API_V1_PREFIX)
app.include_router(products.router, prefix=settings.API_V1_PREFIX)
app.include_router(orders.router, prefix=settings.API_V1_PREFIX)
app.include_router(soil.router, prefix=settings.API_V1_PREFIX)
app.include_router(impact.router, prefix=settings.API_V1_PREFIX)
app.include_router(passport.router, prefix=settings.API_V1_PREFIX)
# The chat assistant: its tools call the services above, never the DB directly.
app.include_router(assistant.router, prefix=settings.API_V1_PREFIX)
# Administration.
app.include_router(admin.router, prefix=settings.API_V1_PREFIX)


# --------------------------------------------------------------------------- #
# Listing photos on the local fallback.
#
# `storage.signed_url()` returns a Supabase signed URL when Supabase is
# configured, and a plain `/uploads/<bucket>/<path>` otherwise. Without this
# mount nothing serves that path, so every listing photo 404s and the frontend
# shows a placeholder where the farmer's photo should be.
#
# Only the `listings` bucket is mounted. Laboratory reports live next to it
# under backend/uploads/lab-reports/ and stay unreachable over HTTP: they are
# evidence an administrator reviews, not public files.
# --------------------------------------------------------------------------- #
if not storage.using_supabase():
    listings_root = storage.LOCAL_ROOT / storage.BUCKET_LISTINGS
    listings_root.mkdir(parents=True, exist_ok=True)
    app.mount(
        f"/uploads/{storage.BUCKET_LISTINGS}",
        StaticFiles(directory=listings_root),
        name="listing-photos",
    )


@app.get("/health", tags=["system"])
@app.get(f"{settings.API_V1_PREFIX}/health", tags=["system"])
def health() -> dict[str, bool]:
    """Liveness probe (SRS 10.2). Served at /health and under /api/v1 too."""
    return {"ok": True}
