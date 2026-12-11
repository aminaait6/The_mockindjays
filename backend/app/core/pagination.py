"""Shared pagination: `?page=&page_size=` in, `{items,total,page,page_size}` out.

SRS v2.0 section 10.1. Every list endpoint marked "paginated" uses this, so the
frontend reads one envelope everywhere.

    from app.core.pagination import Page, PageParams, paginate

    @router.get("/waste", response_model=Page[ListingOut])
    def list_waste(params: PageParams = Depends(), db: Session = Depends(get_db)):
        stmt = select(WasteListing).where(...).order_by(WasteListing.id.desc())
        return paginate(db, stmt, params)

`paginate` runs one COUNT and one windowed SELECT. Always give the statement a
deterministic `order_by`, or rows drift between pages.
"""

from __future__ import annotations

from typing import Annotated, Generic, TypeVar

from fastapi import Query
from pydantic import BaseModel, Field
from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

ItemT = TypeVar("ItemT")

#: Defaults from SRS 10.1 (`?page=1&page_size=20`).
DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100


class PageParams:
    """Query parameters of a paginated endpoint. Use as `Depends()`.

    A plain dependency class rather than a Pydantic model, so an out-of-range
    `?page=0` is answered by FastAPI as a 422 in the agreed error shape.
    """

    def __init__(
        self,
        page: Annotated[int, Query(ge=1, description="1-based page number")] = 1,
        page_size: Annotated[
            int,
            Query(ge=1, le=MAX_PAGE_SIZE, description=f"Items per page (max {MAX_PAGE_SIZE})"),
        ] = DEFAULT_PAGE_SIZE,
    ) -> None:
        self.page = page
        self.page_size = page_size

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size

    @property
    def limit(self) -> int:
        return self.page_size

    def __repr__(self) -> str:  # pragma: no cover - cosmetic
        return f"PageParams(page={self.page}, page_size={self.page_size})"


class Page(BaseModel, Generic[ItemT]):
    """Paginated response envelope: `{items, total, page, page_size}`."""

    items: list[ItemT] = Field(default_factory=list, description="Rows of this page")
    total: int = Field(description="Total rows matching the query, all pages")
    page: int = Field(description="1-based page number of `items`")
    page_size: int = Field(description="Requested page size")


def paginate(
    db: Session,
    stmt: Select,
    params: PageParams,
    item_schema: type[BaseModel] | None = None,
) -> Page:
    """Run `stmt` for one page and wrap the rows in a `Page`.

    Args:
        db: Open session.
        stmt: A `select(...)` with its filters and a deterministic `order_by`.
        params: Page number and size, from `Depends()`.
        item_schema: Optional Pydantic model each row is validated into. Leave
            it out when the route declares `response_model=Page[Something]`
            and FastAPI should do the conversion.

    Returns:
        A `Page` whose `total` is the full row count, ignoring the window.
    """
    total = db.execute(
        select(func.count()).select_from(stmt.order_by(None).subquery())
    ).scalar_one()
    rows = list(db.execute(stmt.offset(params.offset).limit(params.limit)).scalars())
    items = [item_schema.model_validate(row) for row in rows] if item_schema else rows
    return Page(items=items, total=int(total), page=params.page, page_size=params.page_size)


def empty_page(params: PageParams) -> Page:
    """An empty page, for a query that is known to match nothing."""
    return Page(items=[], total=0, page=params.page, page_size=params.page_size)
