"""Supply-side models: agricultural waste from the field to the factory gate.

Owned by the "supply" work stream. Keep every waste-side table in this file so
the two feature branches never edit the same module.

No tables are declared yet on purpose: this module only registers itself with
the shared `Base` so `init_db()` and the test fixtures already import it. Add
your `class Foo(Base)` below and the table appears with zero wiring elsewhere.

Planned tables (see also app/models/core.py):
    - waste_listings     : annonces de dechets publiees par les suppliers
    - purchase_offers    : offres d'achat des companies sur une annonce
    - waste_transactions : transactions confirmees (prix, tonnage, logistique)
"""

from __future__ import annotations

from app.db.base import Base

__all__ = ["Base"]
