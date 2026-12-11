"""Declarative base + metadata helper for create_all()."""

from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Base class for all ORM models."""


def init_db() -> None:
    """Create every table that does not exist yet.

    No Alembic on purpose (24h hackathon): models are the single source of truth.
    Importing app.models here makes sure all mappers are registered before create_all.
    """
    from app.db.session import engine

    # Every model module must be imported here, or its tables are never created.
    import app.models.core  # noqa: F401  (registers the models)
    import app.models.market  # noqa: F401
    import app.models.supply  # noqa: F401

    Base.metadata.create_all(bind=engine)
