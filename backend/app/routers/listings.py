"""Waste listing endpoints — SRS v2.0 section 10.3 (`/waste`).

Empty on purpose: this is the agreed file boundary so two devs can add
endpoints in parallel without ever touching the same module. The router is
already mounted in app/main.py under settings.API_V1_PREFIX, so a new
`@router.post("")` here is live with no change outside this file.

To build here: POST /ai/classify-waste, POST /waste, GET /waste,
GET /waste/mine, GET /waste/{id}, PATCH /waste/{id}.

Use the shared foundation: `app.core.enums` for ListingStatus and
DisposalMethod, `app.core.pagination` for the paginated lists,
`app.core.errors.ApiError` for the `{detail, code}` responses, and
`app.services.reference.resolve_wilaya` for the `wilaya` field.
"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/waste", tags=["waste"])
