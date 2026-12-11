"""Circuvert API — FastAPI application entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.base import init_db
from app.routers import (
    auth,
    batches,
    lab_tests,
    listings,
    offers,
    orders,
    passport,
    products,
    ref,
    transactions,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create missing tables on startup (no Alembic in this project)."""
    init_db()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="API de l'agriculture circulaire en Algerie : dechets agricoles -> fertilisant -> champs.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
app.include_router(ref.router, prefix=settings.API_V1_PREFIX)
# Supply side: dechets du champ jusqu'a l'usine.
app.include_router(listings.router, prefix=settings.API_V1_PREFIX)
app.include_router(offers.router, prefix=settings.API_V1_PREFIX)
app.include_router(transactions.router, prefix=settings.API_V1_PREFIX)
# Market side: production, qualite, vente du fertilisant.
app.include_router(batches.router, prefix=settings.API_V1_PREFIX)
app.include_router(lab_tests.router, prefix=settings.API_V1_PREFIX)
app.include_router(products.router, prefix=settings.API_V1_PREFIX)
app.include_router(orders.router, prefix=settings.API_V1_PREFIX)
app.include_router(passport.router, prefix=settings.API_V1_PREFIX)


@app.get("/health", tags=["system"])
def health() -> dict[str, object]:
    """Liveness probe + which database the API is currently talking to."""
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "database": "sqlite (local dev)" if settings.is_sqlite else "postgres (supabase)",
        "ai_configured": bool(settings.GEMINI_API_KEY),
    }
