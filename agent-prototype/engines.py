"""
GHALLA deterministic engines (pure Python + SQLite).
The LLM agent only CALLS these functions. It never computes numbers itself.
AI recommends, code calculates, the laboratory confirms.
"""
import math
import os
import sqlite3
from datetime import date

DB_PATH = os.path.join(os.path.dirname(__file__), "ghalla.db")

# Editable parameters (UNVERIFIED placeholders: replace with sourced values)
PARAMS = {
    "transport_dzd_per_tonne_km": 200.0,   # illustrative, not a market rate
    "weights": {"type": 0.30, "quantity": 0.20, "distance": 0.40, "timing": 0.10},
    "confidence_threshold": 0.6,
}

ALLOWED_CATEGORIES = ["date_palm_residue", "olive_pomace", "manure", "fruit_veg_residue", "unknown"]
DISCLAIMER = "Indicative. Laboratory validation required."


def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def haversine_km(lat1, lng1, lat2, lng2) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = p2 - p1
    dl = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


# ------------------------------------------------------------------ IA-1 guard
def validate_vision_result(raw: dict) -> dict:
    """Never trust the model output: closed category list, clamped confidence."""
    cat = raw.get("category_code")
    if cat not in ALLOWED_CATEGORIES:
        cat = "unknown"
    try:
        conf = max(0.0, min(1.0, float(raw.get("confidence", 0))))
    except (TypeError, ValueError):
        conf = 0.0
    contamination = bool(raw.get("contamination_visible", False))
    return {
        "category_code": cat,
        "confidence": round(conf, 2),
        "visible_condition": str(raw.get("visible_condition", ""))[:200],
        "contamination_visible": contamination,
        "needs_verification": conf < PARAMS["confidence_threshold"] or contamination or cat == "unknown",
        "disclaimer": "Suggestion based on the photo. Composition and moisture to be confirmed by a laboratory.",
    }


# ------------------------------------------------------------------ IA-2 matcher
def _score_listings(company_id: int):
    """Hard rules + weighted score for every open listing. Returns (company_row, scored_list)."""
    conn = db()
    c = conn.execute("SELECT * FROM companies WHERE id=?", (company_id,)).fetchone()
    if not c:
        conn.close()
        return None, []
    accepted = c["accepted_categories"].split(",")
    rows = conn.execute("SELECT * FROM listings WHERE status='open'").fetchall()
    conn.close()
    w = PARAMS["weights"]
    out = []
    for r in rows:
        if r["category"] not in accepted or r["quantity_kg"] < c["min_qty_kg"]:
            continue
        km = haversine_km(c["lat"], c["lng"], r["lat"], r["lng"])
        if km > c["max_distance_km"]:
            continue
        s_qty = min(1.0, r["quantity_kg"] / (2 * c["min_qty_kg"]))
        s_dist = max(0.0, 1 - km / c["max_distance_km"])
        s_time = 1.0 if r["available_from"] <= date.today().isoformat() else 0.5
        score = w["type"] + w["quantity"] * s_qty + w["distance"] * s_dist + w["timing"] * s_time
        cost = km * (r["quantity_kg"] / 1000) * PARAMS["transport_dzd_per_tonne_km"]
        out.append({
            "listing_id": r["id"], "category": r["category"], "quantity_kg": r["quantity_kg"],
            "wilaya": r["wilaya"], "price_per_kg_dzd": r["price_per_kg"],
            "score": round(score, 2), "distance_km": round(km, 1), "est_transport_dzd": round(cost),
            "breakdown": {"type": 1.0, "quantity": round(s_qty, 2), "distance": round(s_dist, 2), "timing": s_time},
            "explanation": "Accepted category, quantity above your minimum, within your maximum distance.",
        })
    out.sort(key=lambda x: x["score"], reverse=True)
    return c, out


def find_matches(company_id: int, category: str | None = None, limit: int = 5) -> dict:
    c, scored = _score_listings(company_id)
    if not c:
        return {"error": "company profile not found"}
    if category:
        scored = [x for x in scored if x["category"] == category]
    return {"matches": scored[:limit], "note": "Weights and transport cost factor are editable, unverified parameters."}


# ------------------------------------------------------------------ sourcing plan
def list_product_types() -> dict:
    """Products the platform has a recipe for. No recipe => no plan (we never invent recipes)."""
    conn = db()
    rows = conn.execute("SELECT * FROM recipes ORDER BY product_type").fetchall()
    conn.close()
    types: dict = {}
    for r in rows:
        t = types.setdefault(r["product_type"], {"product_type": r["product_type"], "description": r["description"],
                                                  "inputs": [], "verified": True})
        t["inputs"].append({"category": r["category"], "share_pct": r["share_pct"]})
        t["verified"] = t["verified"] and bool(r["verified"])
    return {"product_types": list(types.values()),
            "note": "Recipe shares are reference data. Unverified ones are indicative placeholders."}


def plan_sourcing(company_id: int, product_type: str, batch_input_kg: float) -> dict:
    """Which exact listings to buy, per waste category, to make a chosen product."""
    conn = db()
    recipe = conn.execute("SELECT * FROM recipes WHERE product_type=?", (product_type,)).fetchall()
    conn.close()
    if not recipe:
        return {"error": f"No recipe for '{product_type}'. Use list_product_types; recipes are not invented."}
    c, scored = _score_listings(company_id)
    if not c:
        return {"error": "company profile not found"}

    per_category, total_buy, total_transport, warnings = [], 0.0, 0.0, []
    for r in recipe:
        needed = batch_input_kg * r["share_pct"] / 100
        picked, covered = [], 0.0
        for cand in [x for x in scored if x["category"] == r["category"]]:  # best score first
            if covered >= needed:
                break
            picked.append(cand)
            covered += cand["quantity_kg"]
            total_buy += cand["quantity_kg"] * cand["price_per_kg_dzd"]
            total_transport += cand["est_transport_dzd"]
        shortfall = max(0.0, needed - covered)
        if shortfall > 0:
            warnings.append(f"Shortfall of {round(shortfall)} kg of {r['category']} among listings that match your profile")
        per_category.append({
            "category": r["category"], "share_pct": r["share_pct"], "needed_kg": round(needed),
            "covered_kg": round(covered), "shortfall_kg": round(shortfall),
            "listings": [{"listing_id": p["listing_id"], "quantity_kg": p["quantity_kg"], "wilaya": p["wilaya"],
                          "price_per_kg_dzd": p["price_per_kg_dzd"], "distance_km": p["distance_km"],
                          "est_transport_dzd": p["est_transport_dzd"], "score": p["score"]} for p in picked],
        })
    if any(not r["verified"] for r in recipe):
        warnings.append("Recipe shares are unverified placeholders: confirm the recipe with a laboratory or technician")
    warnings.append("Offers buy whole listings, so covered quantity can exceed the need. Product yield is not calculated.")
    return {"product_type": product_type, "batch_input_kg": batch_input_kg, "per_category": per_category,
            "est_purchase_dzd": round(total_buy), "est_transport_dzd": round(total_transport),
            "warnings": warnings, "disclaimer": DISCLAIMER}


# ------------------------------------------------------------------ offers
def create_offer(company_id: int, listing_id: int, price_per_kg_dzd: float, confirmed: bool) -> dict:
    if not confirmed:
        return {"error": "Offer not placed: the user has not explicitly confirmed."}
    conn = db()
    lst = conn.execute("SELECT * FROM listings WHERE id=?", (listing_id,)).fetchone()
    if not lst or lst["status"] != "open":
        conn.close()
        return {"error": "Listing not found or not open (conflict)."}
    cur = conn.execute("INSERT INTO offers(listing_id, company_id, price_per_kg, total_dzd, status) VALUES (?,?,?,?, 'pending')",
                       (listing_id, company_id, price_per_kg_dzd, price_per_kg_dzd * lst["quantity_kg"]))
    conn.commit()
    oid = cur.lastrowid
    conn.close()
    return {"offer_id": oid, "listing_id": listing_id, "total_dzd": price_per_kg_dzd * lst["quantity_kg"], "status": "pending"}
