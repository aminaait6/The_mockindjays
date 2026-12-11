# Reference data and sources

Deliverable required by SRS v2.0 section 15, enforcing section 7 ("Reference data integrity") and
business rules 13.10 and 13.13:

> Every reference value (carbon, nitrogen, moisture, crop needs, emission factors, calendars)
> carries a source; otherwise it is marked unverified and the UI shows "indicative".

Each reference table in the API therefore exposes two columns: `source` (free text) and `verified`
(boolean). **Nothing below is verified yet.** Until a row's source is a precise citation — title,
year, page or URL — it stays `verified: false`, the UI must label it *indicative*, and the
production assistant answers "analysis required" instead of a number.

To verify a row: find the citation, write it in the `source` column of `backend/seed/seed_ref.py`,
flip that row's `verified` to `True`, re-run `python -m seed.seed_ref`, and record it in the table
below.

---

## 1. Wilayas — `GET /wilayas`

| Field | Status | Source to obtain |
| --- | --- | --- |
| `code`, `name`, `name_ar` | unverified | Official administrative division (codes 1–58, plus 59–69 from loi 26-06 du 04/04/2026) |
| `lat`, `lng` | unverified | Chef-lieu coordinates; to confirm against an official gazetteer |

15 of the 69 wilayas are seeded, covering the zones GHALLA targets first (date-growing South,
olive-growing North, livestock steppe). Completing the list is tracked in `seed/seed_ref.py`.

## 2. Waste categories — `GET /categories`

C/N and moisture ranges feed the production assistant (IA-3). They vary widely with variety,
harvest stage, moisture and storage, and **never replace a laboratory analysis of the real lot**.
All rows are seeded `verified: false`; the ranges below were recalled from the literature and must
be re-sourced before the demo.

| Code | C/N (indicative) | Moisture % (indicative) | Source to obtain |
| --- | --- | --- | --- |
| `date_palm_residue` | 40–90 | 15 | FAO — date palm by-products |
| `date_pomace` | 20–35 | 30 | FAO — date processing residues |
| `olive_pomace` | 25–45 | 55 | IOC — olive pomace characterisation |
| `manure` | 15–25 | 65 | FAO — on-farm composting methods |
| `poultry_litter` | 7–15 | 45 | FAO — on-farm composting methods |
| `cereal_straw` | 60–100 | 12 | FAO — crop residue management |
| `vegetable_residue` | 12–20 | 75 | FAO — vegetable crop residues |
| `tomato_pomace` | 15–25 | 70 | Agro-industry by-products |

## 3. Crops — `GET /crops`

| Code | Name | Status |
| --- | --- | --- |
| `date_palm` | Palmier dattier | identity verified (SRS section 19) |
| `olive` | Olivier | identity verified (SRS section 19) |
| `tomato` | Tomate | identity verified (SRS section 19) |
| `potato` | Pomme de terre | identity verified (SRS section 19) |
| `cereals` | Cereales (ble, orge) | identity verified (SRS section 19) |

`verified: true` here covers the **identity** of the crop only: the list is the one the
specification names. No agronomic value is stored yet. Per-stage needs and salinity tolerance
belong in a future `crop_profiles` table and must each arrive with their own source (SRS 19).

---

## 4. Still to source before the presentation (SRS section 19)

These values are not in the database yet. None may be hard-coded without its source.

| Value | Used by | Source to obtain |
| --- | --- | --- |
| Carbon, nitrogen and moisture per waste type | production assistant (IA-3) | literature, per waste type |
| Crop needs by stage and salinity tolerance | fertilization advisor (IA-4) | agronomic reference, per crop |
| Composting target ranges (C/N, moisture) | production assistant (IA-3) | composting reference |
| Transport parameters (cost per tonne per km) | matching (IA-2), transport cost | logistics reference, editable parameter |
| Road transport emission factor (kg CO2e per t.km) | impact calculation (IA-7) | national or IPCC factor; `emission_factors` table |
| Harvest and residue calendar by crop and wilaya | seasonality (IA-6) | agricultural services; `resource_calendar` table |
| One sourced figure for the problem slide | pitch | official statistics |
| Regional resource associations (date palm in Biskra and Ghardaia, olive in Jijel and Tizi Ouzou, market-garden in Mostaganem) | regional map | official agricultural statistics — plausible but **unverified**, do not present as fact |
| Real functions of SmartWasteUp and other cited initiatives | differentiation slide | their official sources only |

## 5. Claims discipline

- The **declared disposal method** is declarative. The "waste diverted" indicator does not verify
  it and must say so (rule 13.14).
- **Fertilizer substitution** is shown only when the product has verified N, P or K content;
  otherwise `null` with the note "insufficient data" (SRS 14).
- The **national dashboard** only shows a wilaya with at least 3 contributors (rule 13.12).
- A product **without a verified laboratory report can never rank first** in a recommendation
  (IA-4, CA-8).
