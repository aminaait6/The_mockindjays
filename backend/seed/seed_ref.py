"""Seed reference data: wilayas, waste categories and target crops.

Run from the backend folder, with the venv active:
    python -m seed.seed_ref

Idempotent: re-running updates existing rows instead of duplicating them.

Reference data integrity (SRS v2.0 section 7, business rule 13.10): every row
carries a `source`, and `verified` stays False until that source is a precise
citation (title, year, page). Nothing here is verified yet, so the API returns
`verified: false` and the UI must label these values "indicative". The audit
trail lives in docs/data-sources.md.

Encoding: the Arabic names are UTF-8 NFC and travel unchanged to the API's
JSON (checked: identical round-trip on SQLite and on dev.db, PRAGMA
encoding=UTF-8). Never re-save this file as cp1252 / Windows-1252: the Arabic
would be lost.
"""

from __future__ import annotations

from sqlalchemy import select

from app.db.base import init_db
from app.db.session import SessionLocal
from app.models.core import Crop, WasteCategory, Wilaya

# Official wilaya codes and names; the lat/lng are the chef-lieu, to confirm.
# TODO(m1-backend): complete the 69 wilayas (loi 26-06 du 04/04/2026: 11 new
# wilayas, codes 59-69). This sample covers the zones GHALLA targets first
# (date-growing South, olive-growing North, livestock steppe).
WILAYA_SOURCE = "Official administrative division codes; chef-lieu coordinates to be confirmed"

# (code officiel, nom FR, nom AR, lat, lng)
WILAYAS: list[tuple[int, str, str, float, float]] = [
    (1, "Adrar", "أدرار", 27.8743, -0.2939),
    (6, "Bejaia", "بجاية", 36.7509, 5.0567),
    (7, "Biskra", "بسكرة", 34.8504, 5.7280),
    (9, "Blida", "البليدة", 36.4703, 2.8277),
    (15, "Tizi Ouzou", "تيزي وزو", 36.7118, 4.0458),
    (16, "Alger", "الجزائر", 36.7538, 3.0588),
    (17, "Djelfa", "الجلفة", 34.6703, 3.2630),
    (19, "Setif", "سطيف", 36.1911, 5.4137),
    (23, "Annaba", "عنابة", 36.9000, 7.7667),
    (27, "Mostaganem", "مستغانم", 35.9311, 0.0892),
    (31, "Oran", "وهران", 35.6971, -0.6308),
    (33, "Illizi", "إليزي", 26.4833, 8.4667),
    (39, "El Oued", "الوادي", 33.3568, 6.8674),
    (47, "Ghardaia", "غرداية", 32.4909, 3.6734),
    (48, "Relizane", "غليزان", 35.7372, 0.5560),
]

# (code, nom FR, nom AR, C/N min, C/N max, humidite % indicative, reference)
#
# WARNING — the C/N and moisture figures below are INDICATIVE RANGES from the
# literature (FAO, IOC, agro-industry publications), cited from memory and TO
# BE VERIFIED before any production use or display as analysis data. They vary
# widely with variety, harvest stage, moisture and storage, and never replace a
# laboratory analysis of the real lot. Every row is therefore seeded with
# verified=False, which makes the production assistant (IA-3) answer
# "analysis required" rather than a number it cannot stand behind.
# To do: source each range precisely (title, year, page), record it in
# docs/data-sources.md, then flip `verified` to True for that row only.
WASTE_CATEGORIES: list[tuple[str, str, str, float | None, float | None, float | None, str]] = [
    (
        "date_palm_residue", "Palmes et residus de palmier dattier", "مخلفات النخيل",
        40.0, 90.0, 15.0, "FAO — date palm by-products (to be sourced precisely)",
    ),
    (
        "date_pomace", "Rebuts et pulpe de dattes", "بقايا التمور",
        20.0, 35.0, 30.0, "FAO — date processing residues (to be sourced precisely)",
    ),
    (
        "olive_pomace", "Grignons et margines d'olive", "تفل الزيتون",
        25.0, 45.0, 55.0, "IOC — olive pomace characterisation (to be sourced precisely)",
    ),
    (
        "manure", "Fumier (bovin, ovin)", "روث الحيوانات",
        15.0, 25.0, 65.0, "FAO — on-farm composting methods (to be sourced precisely)",
    ),
    (
        "poultry_litter", "Fientes et litiere de volaille", "مخلفات الدواجن",
        7.0, 15.0, 45.0, "FAO — on-farm composting methods (to be sourced precisely)",
    ),
    (
        "cereal_straw", "Pailles de cereales (ble, orge)", "تبن الحبوب",
        60.0, 100.0, 12.0, "FAO — crop residue management (to be sourced precisely)",
    ),
    (
        "vegetable_residue", "Residus maraichers", "مخلفات الخضروات",
        12.0, 20.0, 75.0, "FAO — vegetable crop residues (to be sourced precisely)",
    ),
    (
        "tomato_pomace", "Residus de transformation de tomate", "مخلفات تحويل الطماطم",
        15.0, 25.0, 70.0, "Agro-industry by-products (to be sourced precisely)",
    ),
]

# The five target crops of SRS section 19. Identity only: per-stage needs and
# salinity tolerance are not stored until they arrive with their source.
CROP_SOURCE = "GHALLA SRS v2.0 section 19 (target crops); agronomic values not yet sourced"

# (code, nom FR, nom AR)
CROPS: list[tuple[str, str, str]] = [
    ("date_palm", "Palmier dattier", "نخيل التمر"),
    ("olive", "Olivier", "الزيتون"),
    ("tomato", "Tomate", "الطماطم"),
    ("potato", "Pomme de terre", "البطاطا"),
    ("cereals", "Cereales (ble, orge)", "الحبوب"),
]


def main() -> None:
    init_db()
    with SessionLocal() as db:
        for code, name_fr, name_ar, lat, lng in WILAYAS:
            wilaya = db.get(Wilaya, code)
            if wilaya is None:
                wilaya = Wilaya(id=code)
                db.add(wilaya)
            wilaya.name_fr = name_fr
            wilaya.name_ar = name_ar
            wilaya.lat = lat
            wilaya.lng = lng
            wilaya.source = WILAYA_SOURCE
            wilaya.verified = False

        for code, name_fr, name_ar, cn_min, cn_max, moisture, source in WASTE_CATEGORIES:
            category = db.execute(
                select(WasteCategory).where(WasteCategory.code == code)
            ).scalar_one_or_none()
            if category is None:
                category = WasteCategory(code=code)
                db.add(category)
            category.name_fr = name_fr
            category.name_ar = name_ar
            category.typical_cn_min = cn_min
            category.typical_cn_max = cn_max
            category.typical_moisture_pct = moisture
            category.source = source
            # No precise citation yet: the UI must show these as indicative.
            category.verified = False

        for code, name_fr, name_ar in CROPS:
            crop = db.execute(select(Crop).where(Crop.code == code)).scalar_one_or_none()
            if crop is None:
                crop = Crop(code=code)
                db.add(crop)
            crop.name_fr = name_fr
            crop.name_ar = name_ar
            crop.source = CROP_SOURCE
            # The crop list itself comes from the specification; only the
            # agronomic values attached to it later need a separate source.
            crop.verified = True

        db.commit()

    print(
        f"Seed OK: {len(WILAYAS)} wilayas, {len(WASTE_CATEGORIES)} waste categories, "
        f"{len(CROPS)} crops. Waste categories are seeded verified=false "
        "(see docs/data-sources.md)."
    )


if __name__ == "__main__":
    main()
