"""Market-side models: production batches, quality, and the fertilizer market.

Owned by the "market" work stream. Keep every fertilizer-side table in this
file so the two feature branches never edit the same module.

No tables are declared yet on purpose: this module only registers itself with
the shared `Base` so `init_db()` and the test fixtures already import it. Add
your `class Foo(Base)` below and the table appears with zero wiring elsewhere.

Planned tables (see also app/models/core.py):
    - production_batches   : lots de production de fertilisant chez une company
    - lab_tests            : analyses labo d'un lot (NPK, pH, C/N, metaux lourds)
    - fertilizer_products  : produits fertilisants mis en vente
    - fertilizer_orders    : commandes de fertilisant passees par les buyers
"""

from __future__ import annotations

from app.db.base import Base

__all__ = ["Base"]
