"""Seed reference data: Algerian wilayas + agricultural waste categories.

Run from the backend folder, with the venv active:
    python -m seed.seed_ref

Idempotent: re-running updates existing rows instead of duplicating them.
"""

from __future__ import annotations

from sqlalchemy import select

from app.db.base import init_db
from app.db.session import SessionLocal
from app.models.core import WasteCategory, Wilaya

# (code officiel, nom FR, nom AR, lat, lng) — chef-lieu de wilaya.
# Les noms AR sont en UTF-8 NFC et transitent tels quels jusqu'au JSON de l'API
# (verifie : round-trip identique sur SQLite et sur dev.db, PRAGMA encoding=UTF-8).
# Ne pas reenregistrer ce fichier en cp1252 / Windows-1252 : l'arabe serait perdu.
# TODO(m1-backend): completer les 69 wilayas (loi 26-06 du 04/04/2026 : 11
# nouvelles wilayas, codes 59-69) ; echantillon representatif des zones ciblees
# par Circuvert (Sud dattier, Nord oleicole, steppe d'elevage).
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
    (31, "Oran", "وهران", 35.6971, -0.6308),
    (33, "Illizi", "إليزي", 26.4833, 8.4667),
    (39, "El Oued", "الوادي", 33.3568, 6.8674),
    (47, "Ghardaia", "غرداية", 32.4909, 3.6734),
    (48, "Relizane", "غليزان", 35.7372, 0.5560),
]

# (code, nom FR, C/N min, C/N max, reference)
# Les ratios C/N orientent le compostage : un melange cible ~25-35.
#
# ATTENTION — les valeurs C/N ci-dessous sont des FOURCHETTES INDICATIVES issues
# de la litterature (FAO, IOC, publications agro-industrielles), citees de
# memoire et A VERIFIER avant toute mise en production ou affichage a
# l'utilisateur comme une donnee d'analyse. Elles varient fortement selon la
# variete, le stade de recolte, le taux d'humidite et le mode de stockage, et ne
# remplacent jamais une analyse de laboratoire sur le lot reel (cf. lab_tests).
# A faire : sourcer chaque fourchette sur une reference precise (titre, annee,
# page) et remplacer source_ref par cette citation complete.
WASTE_CATEGORIES: list[tuple[str, str, float | None, float | None, str]] = [
    ("palm_fronds", "Palmes et residus de palmier dattier", 40.0, 90.0, "FAO — date palm by-products"),
    ("date_pomace", "Rebuts et pulpe de dattes", 20.0, 35.0, "FAO — date processing residues"),
    ("olive_pomace", "Margines et grignons d'olive", 25.0, 45.0, "IOC — olive pomace characterisation"),
    ("cattle_manure", "Fumier bovin", 15.0, 25.0, "FAO — on-farm composting methods"),
    ("poultry_litter", "Fientes et litiere de volaille", 7.0, 15.0, "FAO — on-farm composting methods"),
    ("sheep_manure", "Fumier ovin", 15.0, 20.0, "FAO — on-farm composting methods"),
    ("cereal_straw", "Pailles de cereales (ble, orge)", 60.0, 100.0, "FAO — crop residue management"),
    ("greenhouse_residues", "Residus maraichers de serre", 12.0, 20.0, "FAO — vegetable crop residues"),
    ("tomato_pomace", "Residus de transformation de tomate", 15.0, 25.0, "Agro-industry by-products"),
]


def main() -> None:
    init_db()
    with SessionLocal() as db:
        for code, name_fr, name_ar, lat, lng in WILAYAS:
            wilaya = db.get(Wilaya, code)
            if wilaya is None:
                db.add(Wilaya(id=code, name_fr=name_fr, name_ar=name_ar, lat=lat, lng=lng))
            else:
                wilaya.name_fr, wilaya.name_ar, wilaya.lat, wilaya.lng = name_fr, name_ar, lat, lng

        for code, name_fr, cn_min, cn_max, ref in WASTE_CATEGORIES:
            category = db.execute(
                select(WasteCategory).where(WasteCategory.code == code)
            ).scalar_one_or_none()
            if category is None:
                db.add(
                    WasteCategory(
                        code=code,
                        name_fr=name_fr,
                        typical_cn_min=cn_min,
                        typical_cn_max=cn_max,
                        source_ref=ref,
                    )
                )
            else:
                category.name_fr = name_fr
                category.typical_cn_min = cn_min
                category.typical_cn_max = cn_max
                category.source_ref = ref

        db.commit()

    print(f"Seed OK : {len(WILAYAS)} wilayas, {len(WASTE_CATEGORIES)} categories de dechets.")


if __name__ == "__main__":
    main()
