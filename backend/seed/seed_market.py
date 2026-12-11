"""Seed market-side reference data: emission factors and process targets.

Run from the backend folder, with the venv active:
    python -m seed.seed_market

Idempotent: re-running updates existing rows instead of duplicating them.
Prints a Markdown section to paste into docs/data-sources.md (this script
never edits that file itself).

Reference data integrity (SRS v2.0 section 7, business rules 13.10 and 13.13):
every row carries a `source`, and `verified` stays False until that source is
a precise citation. **Nothing here is verified**, so the impact reports are
labelled indicative and the planner's range warnings say "analysis required".
"""

from __future__ import annotations

from sqlalchemy import select

from app.ai.impact import FACTORS_VERSION, TRANSPORT_FACTOR_CODE, TRANSPORT_FACTOR_UNIT
from app.db.base import init_db
from app.db.session import SessionLocal
from app.models.core import WasteCategory
from app.models.market import EmissionFactor, ProcessTarget, ProductRecipe

_TO_SOURCE = "à sourcer"

# (code, value, unit, source, verified)
#
# WARNING - the road transport factor below is NOT a sourced value. It is the
# figure implied by the illustrative example of SRS section 10.10
# (61.1 kg CO2e for 38.2 km and 4 t => 0.4 kg CO2e per t.km), kept so the
# formula runs end to end during the demo. Business rule 13.13 therefore
# applies: the row is unverified and every report built on it is shown as
# indicative. To verify: find a national or IPCC road freight factor, write the
# citation in `source`, set verified=True, bump FACTORS_VERSION in
# app/ai/impact.py, and record it in docs/data-sources.md.
EMISSION_FACTORS: list[tuple[str, float, str, str, bool]] = [
    (
        TRANSPORT_FACTOR_CODE,
        0.4,
        TRANSPORT_FACTOR_UNIT,
        f"{_TO_SOURCE} - placeholder implied by the SRS 10.10 example, not a sourced factor",
        False,
    ),
]

# (process_type, C/N min, C/N max, humidite min %, humidite max %, source, verified)
#
# WARNING - the composting target ranges are the commonly cited ones
# (C/N around 25-35, moisture around 50-60 %) but are NOT sourced here. They
# only decide whether a mix is flagged "outside target range"; they never
# authorise a batch. The company may override them per request, and such an
# override is never presented as reference data.
PROCESS_TARGETS: list[tuple[str, float, float, float, float, str, bool]] = [
    (
        "composting",
        25.0,
        35.0,
        50.0,
        60.0,
        f"{_TO_SOURCE} - commonly cited composting ranges, citation required",
        False,
    ),
]


DATA_SOURCES_SECTION = """
## 6. Market-side reference data (seeded by `backend/seed/seed_market.py`)

Nothing in this section is verified. Each row is seeded `verified: false`, so
the API labels every value built on it "indicative" (SRS section 7, business
rules 13.10 and 13.13).

### Emission factors - table `emission_factors`

| Code | Value | Unit | Status | Source to obtain |
| --- | --- | --- | --- | --- |
| `road_transport` | 0.4 | kg CO2e per t.km | unverified | A national or IPCC road freight factor. The seeded value is only the figure implied by the illustrative example of SRS 10.10 (61.1 kg for 38.2 km and 4 t); it is **not** a sourced factor. |

Used by `GET /impact/*` as `distance (km) x mass (t) x factor`. The factor set
in force is stamped on every stored report as `factors_version`
(currently `{factors_version}`): bump it in `app/ai/impact.py` whenever a value
changes, so reports already shown to a farmer stay readable.

### Process target ranges - table `process_targets`

| Process | C/N target | Moisture target | Status | Source to obtain |
| --- | --- | --- | --- | --- |
| `composting` | 25-35 | 50-60 % | unverified | A composting reference giving both ranges (title, year, page). |

Used by `POST /batches/plan` and `POST /batches` to decide the "C/N outside
target range" and "Moisture outside target range" warnings. A company may
override them per request; an override is never stored as reference data.

### Crop rules - `app/ai/advisor.py` (`CROP_RULES`, not a table yet)

| Crop | Nitrogen demand | Salinity threshold (dS/m) | Organic matter priority | Status |
| --- | --- | --- | --- | --- |
| `date_palm` | medium | 8.0 | high | unverified |
| `olive` | medium | 6.0 | high | unverified |
| `tomato` | high | 2.5 | medium | unverified |
| `potato` | high | 1.7 | medium | unverified |
| `cereals` | high | 6.0 | medium | unverified |

These decide the advisor's ranking and the `?crop=` filter of `GET /products`,
never a dose. Every recommendation carries the flag
"crop reference data not verified: indicative" while this stays unsourced.
Source to obtain: per-crop salinity tolerance and nutrient needs by stage
(SRS section 19). Once sourced, move them into a `crop_profiles` table with
`source` and `verified` columns, like every other reference table.
""".strip()


# (product_type, name_fr, description_fr, [(category_code, share_pct), ...])
#
# WARNING - these shares are NOT sourced. They are plausible placeholders so
# the assistant's sourcing plan runs end to end during the demo, and they are
# seeded verified=False: business rule 13.10 applies, so every plan built on
# them is shown as "indicatif". The assistant refuses to plan a product that
# has no row here rather than invent a ratio.
# To verify: get a composting recipe from a technical institute (ITDAS/INRAA),
# write the citation in `source`, set verified=True, and record it in
# docs/data-sources.md.
PRODUCT_RECIPES: list[tuple[str, str, str, list[tuple[str, float]]]] = [
    (
        "palm_manure_compost",
        "Compost palmes + fumier",
        "Compost \u00e0 base de palmes broy\u00e9es et de fumier.",
        [("date_palm_residue", 65.0), ("manure", 35.0)],
    ),
    (
        "olive_manure_compost",
        "Compost grignons + fumier",
        "Compost \u00e0 base de grignons d'olive et de fumier.",
        [("olive_pomace", 70.0), ("manure", 30.0)],
    ),
    (
        "straw_manure_compost",
        "Compost pailles + fumier",
        "Compost \u00e0 base de pailles de c\u00e9r\u00e9ales et de fumier.",
        [("cereal_straw", 60.0), ("manure", 40.0)],
    ),
]

RECIPE_SOURCE = f"{_TO_SOURCE} - r\u00e9partition indicative, non sourc\u00e9e"


def _seed_recipes(db) -> tuple[int, list[str]]:
    """Load the recipes, keyed on (product_type, category).

    A recipe whose categories are not all in `waste_categories` yet is skipped
    whole and named in the return value: this script can run before the
    reference table is complete, and a partial recipe would be worse than none.
    """
    rows = 0
    skipped: list[str] = []
    for product_type, name_fr, description_fr, inputs in PRODUCT_RECIPES:
        total = sum(share for _, share in inputs)
        if round(total, 6) != 100.0:
            raise SystemExit(f"recipe {product_type}: shares sum to {total}, not 100")
        categories = {
            code: db.execute(
                select(WasteCategory).where(WasteCategory.code == code)
            ).scalar_one_or_none()
            for code, _ in inputs
        }
        missing = sorted(code for code, row in categories.items() if row is None)
        if missing:
            skipped.append(f"{product_type} (catégorie absente : {', '.join(missing)})")
            continue
        for category_code, share_pct in inputs:
            category = categories[category_code]
            recipe = db.execute(
                select(ProductRecipe).where(
                    ProductRecipe.product_type == product_type,
                    ProductRecipe.category_id == category.id,
                )
            ).scalar_one_or_none()
            if recipe is None:
                recipe = ProductRecipe(product_type=product_type, category_id=category.id)
                db.add(recipe)
            recipe.name_fr = name_fr
            recipe.description_fr = description_fr
            recipe.share_pct = share_pct
            recipe.source = RECIPE_SOURCE
            recipe.verified = False
            rows += 1
    return rows, skipped


def main() -> None:
    init_db()
    with SessionLocal() as db:
        for code, value, unit, source, verified in EMISSION_FACTORS:
            factor = db.execute(
                select(EmissionFactor).where(EmissionFactor.code == code)
            ).scalar_one_or_none()
            if factor is None:
                factor = EmissionFactor(code=code)
                db.add(factor)
            factor.value = value
            factor.unit = unit
            factor.source = source
            factor.verified = verified

        for (
            process_type,
            cn_min,
            cn_max,
            moisture_min,
            moisture_max,
            source,
            verified,
        ) in PROCESS_TARGETS:
            target = db.execute(
                select(ProcessTarget).where(ProcessTarget.process_type == process_type)
            ).scalar_one_or_none()
            if target is None:
                target = ProcessTarget(process_type=process_type)
                db.add(target)
            target.cn_min = cn_min
            target.cn_max = cn_max
            target.moisture_min_pct = moisture_min
            target.moisture_max_pct = moisture_max
            target.source = source
            target.verified = verified

        recipe_rows, skipped_recipes = _seed_recipes(db)

        db.commit()

    print(
        f"Seed OK: {len(EMISSION_FACTORS)} emission factor(s), "
        f"{len(PROCESS_TARGETS)} process target range(s), "
        f"{recipe_rows} recipe row(s). "
        "Every row is seeded verified=false."
    )
    for skipped in skipped_recipes:
        print(f"  recette ignorée : {skipped}")
    print()
    print("--- paste into docs/data-sources.md ---")
    print(DATA_SOURCES_SECTION.replace("{factors_version}", FACTORS_VERSION))
    print("--- end ---")


if __name__ == "__main__":
    main()
