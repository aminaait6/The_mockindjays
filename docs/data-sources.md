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

---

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
(currently `2026-12-a`): bump it in `app/ai/impact.py` whenever a value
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

### Product recipes - `product_recipes` (seeded by `seed/seed_market.py`)

Which waste categories make a product, and in what share. Read by the
assistant's `list_product_types` and `plan_sourcing` tools only.

| Product | Inputs | Status |
| --- | --- | --- |
| `palm_manure_compost` | `date_palm_residue` 65 % + `manure` 35 % | unverified |
| `olive_manure_compost` | `olive_pomace` 70 % + `manure` 30 % | unverified |
| `straw_manure_compost` | `cereal_straw` 60 % + `manure` 40 % | unverified |

**The shares are placeholders.** They are plausible compost ratios, not
sourced ones, so every row is seeded `verified=false` and every sourcing plan
built on them is labelled "indicatif" in the interface. A product with no row
here gets no plan at all: the assistant refuses rather than invent a ratio.

Source to obtain: C/N-balanced mix ratios per feedstock pair for Algerian
conditions. Once sourced, set `source` to the citation and `verified=true`,
which removes the warning from the plan without any code change.
