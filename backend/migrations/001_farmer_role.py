"""One-off: fold the `supplier` and `buyer` roles into `farmer`.

`UserRole` no longer has a `supplier` or a `buyer` member (see
docs/decisions.md), so every row that still carries one of those values makes
SQLAlchemy raise `LookupError` the moment it loads that user. There is no
migration tool in this project yet, so this script does the one thing needed,
in raw SQL, and can be run twice without harm.

    python -m migrations.001_farmer_role [path/to/dev.db]
"""

from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

DEFAULT_DB = Path(__file__).resolve().parent.parent / "dev.db"


def migrate(db_path: Path) -> int:
    """Rewrite the dead role values. Returns the number of rows changed."""
    if not db_path.exists():
        print(f"No database at {db_path}: nothing to migrate.")
        return 0
    with sqlite3.connect(db_path) as connection:
        cursor = connection.execute(
            "UPDATE users SET role = 'farmer' WHERE role IN ('supplier', 'buyer')"
        )
        changed = cursor.rowcount
        connection.commit()
    return changed


def main() -> None:
    db_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_DB
    changed = migrate(db_path)
    print(f"{changed} account(s) moved to the farmer role in {db_path}.")


if __name__ == "__main__":
    main()
