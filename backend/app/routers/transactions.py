"""Waste transactions endpoints (transactions confirmees).

Empty on purpose: this is the agreed file boundary so two devs can add
endpoints in parallel without ever touching the same module. The router is
already mounted in app/main.py under settings.API_V1_PREFIX, so a new
`@router.get(...)` here is live with no change outside this file.
"""

from __future__ import annotations

from fastapi import APIRouter

router = APIRouter(prefix="/transactions", tags=["transactions"])
