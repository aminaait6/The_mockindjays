import engines as e

def test_offer_needs_confirmation():
    assert "error" in e.create_offer(1, 1, 6, False)

def test_offer_confirmed():
    assert e.create_offer(1, 1, 6, True)["status"] == "pending"

def test_matches_respect_hard_rules():
    ids = {m["category"] for m in e.find_matches(1)["matches"]}
    assert ids <= {"date_palm_residue", "manure"}

def test_vision_guard():
    r = e.validate_vision_result({"category_code": "plastic", "confidence": 5})
    assert r["category_code"] == "unknown" and r["confidence"] == 1.0 and r["needs_verification"]


def test_sourcing_plan_palm_manure():
    r = e.plan_sourcing(1, "palm_manure_compost", 5000)
    cats = {c["category"]: c for c in r["per_category"]}
    assert cats["date_palm_residue"]["needed_kg"] == 3250
    assert cats["date_palm_residue"]["shortfall_kg"] == 0
    assert cats["manure"]["listings"]            # exact listings returned
    assert any("unverified" in w.lower() for w in r["warnings"])

def test_sourcing_unaccepted_category_is_shortfall():
    r = e.plan_sourcing(1, "olive_manure_compost", 1000)
    olive = [c for c in r["per_category"] if c["category"] == "olive_pomace"][0]
    assert olive["shortfall_kg"] == 700 and olive["listings"] == []

def test_no_recipe_no_plan():
    assert "error" in e.plan_sourcing(1, "magic_fertilizer", 1000)
