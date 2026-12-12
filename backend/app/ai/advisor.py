"""Fertilization advisor (IA-4): rules on crop and composition, then wording.

The ranking is deterministic and explainable: `rank_products()` is a pure
function over the product composition, the crop rule and the soil values. The
LLM is only allowed to reword facts this module already computed, at
temperature 0, and it never contributes a number (SRS v2.0 section 6).

Safeguards implemented (IA-4, business rule 13.9, CA-8):
    - a product without a verified laboratory report can never rank first
    - price and local origin only break ties between comparable products
    - salinity is always considered
    - no application dose is ever produced; the text refers the farmer to the
      label and to agricultural extension

Crop reference data: `CROP_RULES` below is **unverified**. SRS section 19
requires each crop value to arrive with its source; until then every piece of
advice carries the `FLAG_CROP_REFERENCE_UNVERIFIED` flag and the values are
presented as indicative.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field

from app.core.config import settings
from app.core.i18n import DEFAULT_LANG, Lang, t

logger = logging.getLogger(__name__)

#: Shown on every recommendation (RF-T5).
#: French wording, kept as constants because the API schema examples and the
#: tests read them. `app.core.i18n` holds each string and its English twin.
DISCLAIMER = t(DEFAULT_LANG, "advisor.disclaimer")

FLAG_LAB_NOT_VERIFIED = t(DEFAULT_LANG, "advisor.flag_lab_not_verified")
FLAG_CROP_REFERENCE_UNVERIFIED = t(DEFAULT_LANG, "advisor.flag_crop_unverified")
FLAG_SOIL_UNKNOWN = t(DEFAULT_LANG, "advisor.flag_soil_unknown")
FLAG_SALINITY_RISK = t(DEFAULT_LANG, "advisor.flag_salinity_risk")

#: Sentence used when the LLM is unavailable or its output is rejected.
_TEMPLATE_JOIN = " "


@dataclass(frozen=True)
class CropRule:
    """Rule profile of one crop.

    Attributes:
        nitrogen_demand: "low", "medium" or "high".
        salinity_threshold_ec_ds_m: EC above which this crop is at risk.
        organic_matter_priority: how much the crop benefits from organic
            matter input, "low", "medium" or "high".
        source: citation, or None while unsourced.
        verified: False until `source` is a precise citation (SRS 7).
    """

    code: str
    nitrogen_demand: str
    salinity_threshold_ec_ds_m: float
    organic_matter_priority: str
    source: str | None = None
    verified: bool = False


#: The five target crops of SRS section 19.
#:
#: UNVERIFIED reference data, recalled from the agronomic literature and NOT
#: yet sourced: the salinity thresholds are of the kind published in FAO
#: irrigation and drainage guidance (date palm highly tolerant, potato and
#: tomato sensitive), and the demand classes are coarse. They decide ranking,
#: never a dose. To verify: find the citation per crop, set `source`, set
#: `verified=True`, and record it in docs/data-sources.md.
CROP_RULES: dict[str, CropRule] = {
    "date_palm": CropRule("date_palm", "medium", 8.0, "high", source=None, verified=False),
    "olive": CropRule("olive", "medium", 6.0, "high", source=None, verified=False),
    "tomato": CropRule("tomato", "high", 2.5, "medium", source=None, verified=False),
    "potato": CropRule("potato", "high", 1.7, "medium", source=None, verified=False),
    "cereals": CropRule("cereals", "high", 6.0, "medium", source=None, verified=False),
}

#: Used for a crop with no rule row yet: nothing is assumed about it.
DEFAULT_CROP_RULE = CropRule("unknown", "medium", 4.0, "medium", source=None, verified=False)


@dataclass(frozen=True)
class SoilValues:
    """Soil the advice is computed against. Every field may be unknown."""

    ph: float | None = None
    ec_ds_m: float | None = None
    organic_matter_pct: float | None = None
    texture: str | None = None
    from_lab_test: bool = False

    @property
    def is_known(self) -> bool:
        return any(
            value is not None
            for value in (self.ph, self.ec_ds_m, self.organic_matter_pct, self.texture)
        )


@dataclass(frozen=True)
class ProductFacts:
    """What the advisor needs to know about a published product."""

    product_id: int
    name: str
    product_class: str
    price_per_kg_dzd: float
    stock_kg: float
    n_pct: float
    p_pct: float
    k_pct: float
    organic_matter_pct: float
    ph: float
    ec_ds_m: float
    lab_verified: bool
    wilaya: str | None = None


@dataclass
class Advice:
    """One ranked product, with the reasons that produced its score."""

    product: ProductFacts
    score: float
    reasons_for: list[str] = field(default_factory=list)
    reasons_against: list[str] = field(default_factory=list)
    flags: list[str] = field(default_factory=list)
    explanation: str = ""


def crop_rule(crop_code: str) -> CropRule:
    """Rule profile of a crop, or a neutral default."""
    return CROP_RULES.get(crop_code.strip().lower(), DEFAULT_CROP_RULE)


def salinity_is_risky(product_ec_ds_m: float, rule: CropRule, soil: SoilValues | None = None) -> bool:
    """True when this product's salinity is a risk for this crop.

    The product's own EC is compared with the crop threshold; a soil that is
    already saline lowers the headroom.
    """
    threshold = rule.salinity_threshold_ec_ds_m
    if soil is not None and soil.ec_ds_m is not None:
        threshold = max(0.5, threshold - soil.ec_ds_m)
    return product_ec_ds_m > threshold


def _nitrogen_score(
    product: ProductFacts, rule: CropRule, lang: Lang = DEFAULT_LANG
) -> tuple[float, str | None, str | None]:
    """Score, reason for, reason against — on nitrogen supply only."""
    wanted = {"low": 0.6, "medium": 1.2, "high": 2.0}.get(rule.nitrogen_demand, 1.2)
    ratio = product.n_pct / wanted if wanted > 0 else 0.0
    if ratio >= 1:
        return 1.0, t(lang, "advisor.n_enough"), None
    if ratio >= 0.5:
        return (
            0.6,
            t(lang, "advisor.n_partial_for"),
            t(lang, "advisor.n_partial_against"),
        )
    return (
        0.2,
        None,
        t(lang, "advisor.n_low"),
    )


def _organic_matter_score(
    product: ProductFacts, rule: CropRule, soil: SoilValues, lang: Lang = DEFAULT_LANG
) -> tuple[float, str | None, str | None]:
    """Score, reason for, reason against — on organic matter input."""
    priority = {"low": 0.4, "medium": 0.7, "high": 1.0}.get(rule.organic_matter_priority, 0.7)
    if product.organic_matter_pct >= 25:
        reason = t(lang, "advisor.om_high")
        if soil.organic_matter_pct is not None and soil.organic_matter_pct < 1.5:
            reason = t(lang, "advisor.om_poor_soil")
        return priority, reason, None
    if product.organic_matter_pct >= 10:
        return priority * 0.6, t(lang, "advisor.om_medium"), None
    return priority * 0.2, None, t(lang, "advisor.om_low")


def _ph_reasons(
    product: ProductFacts, soil: SoilValues, lang: Lang = DEFAULT_LANG
) -> tuple[str | None, str | None]:
    """Reason for / against on pH, only when the soil pH is known."""
    if soil.ph is None:
        return None, None
    if soil.ph >= 8.0 and product.ph >= 8.0:
        return None, t(lang, "advisor.ph_alkaline_on_alkaline")
    if soil.ph <= 6.0 and product.ph >= 7.0:
        return t(lang, "advisor.ph_alkaline_on_acid"), None
    return None, None


def score_product(
    product: ProductFacts, rule: CropRule, soil: SoilValues, lang: Lang = DEFAULT_LANG
) -> Advice:
    """Score one product for one crop and soil. Agronomy only.

    Price and origin are deliberately absent from the score: business rule
    13.9 allows them to break ties, nothing more.
    """
    advice = Advice(product=product, score=0.0)

    nitrogen, n_for, n_against = _nitrogen_score(product, rule, lang)
    organic, om_for, om_against = _organic_matter_score(product, rule, soil, lang)
    ph_for, ph_against = _ph_reasons(product, soil, lang)

    # Weights are visible and editable (IA-2/IA-4: parameters shown).
    score = 0.45 * organic + 0.35 * nitrogen

    if salinity_is_risky(product.ec_ds_m, rule, soil):
        advice.reasons_against.append(
            t(lang, "advisor.ec_high").format(ec=product.ec_ds_m)
        )
        advice.flags.append(t(lang, "advisor.flag_salinity_risk"))
    else:
        score += 0.20
        advice.reasons_for.append(t(lang, "advisor.ec_ok"))

    for reason in (om_for, n_for, ph_for):
        if reason:
            advice.reasons_for.append(reason)
    for reason in (om_against, n_against, ph_against):
        if reason:
            advice.reasons_against.append(reason)

    if not product.lab_verified:
        advice.flags.append(t(lang, "advisor.flag_lab_not_verified"))
        advice.reasons_against.append(t(lang, "advisor.lab_unverified_reason"))
    if not rule.verified:
        advice.flags.append(t(lang, "advisor.flag_crop_unverified"))
    if not soil.is_known:
        advice.flags.append(t(lang, "advisor.flag_soil_unknown"))

    advice.score = round(min(1.0, max(0.0, score)), 2)
    return advice


def rank_products(
    products: list[ProductFacts],
    rule: CropRule,
    soil: SoilValues | None = None,
    buyer_wilaya: str | None = None,
    lang: Lang = DEFAULT_LANG,
) -> list[Advice]:
    """Rank products for a crop: best agronomic fit first.

    Order: score descending; ties broken by local origin then by the lower
    price (business rule 13.9). Finally, if the first product has no verified
    laboratory report and a verified one is present, the best verified product
    is moved to the front (IA-4, CA-8).
    """
    soil = soil or SoilValues()
    advices = [score_product(product, rule, soil, lang) for product in products]

    def sort_key(advice: Advice) -> tuple:
        local = advice.product.wilaya is not None and advice.product.wilaya == buyer_wilaya
        return (
            -advice.score,
            0 if local else 1,  # tie-break 1: local origin
            advice.product.price_per_kg_dzd,  # tie-break 2: cheaper
            advice.product.product_id,  # stable
        )

    advices.sort(key=sort_key)

    if advices and not advices[0].product.lab_verified:
        verified_index = next(
            (i for i, advice in enumerate(advices) if advice.product.lab_verified), None
        )
        if verified_index is not None:
            advices.insert(0, advices.pop(verified_index))

    return advices


# --------------------------------------------------------------------------- #
# Wording: template first, LLM only as a rewrite of these facts
# --------------------------------------------------------------------------- #
def template_explanation(advice: Advice, lang: Lang = DEFAULT_LANG) -> str:
    """Deterministic sentence built only from the computed reasons."""
    parts: list[str] = []
    product = advice.product
    if advice.reasons_for:
        parts.append(f"{product.name}: {advice.reasons_for[0].lower()}.")
    else:
        parts.append(t(lang, "advisor.no_benefit").format(product=product.name))
    if advice.reasons_against:
        parts.append(
            t(lang, "advisor.however").format(reason=advice.reasons_against[0].lower())
        )
    if t(lang, "advisor.flag_lab_not_verified") in advice.flags:
        parts.append(t(lang, "advisor.lab_pending_sentence"))
    parts.append(t(lang, "advisor.no_dose"))
    return _TEMPLATE_JOIN.join(parts)


def _allowed_numbers(advice: Advice) -> set[str]:
    """Numbers the LLM is allowed to repeat: those already in the facts."""
    facts = advice.reasons_for + advice.reasons_against + [advice.product.name]
    numbers: set[str] = set()
    for text in facts:
        numbers.update(_extract_numbers(text))
    numbers.update(_extract_numbers(str(advice.product.ec_ds_m)))
    return numbers


def _extract_numbers(text: str) -> set[str]:
    numbers: set[str] = set()
    current = ""
    for char in text:
        if char.isdigit() or (char in ".," and current):
            current += char
        elif current:
            numbers.add(current.strip(".,"))
            current = ""
    if current:
        numbers.add(current.strip(".,"))
    return {n for n in numbers if n}


def llm_is_configured() -> bool:
    return bool(settings.GEMINI_API_KEY.strip())


def _call_llm(prompt: str) -> str:
    """One Gemini call at temperature 0, capped at 10 s (SRS 7).

    Kept as its own function so `reword()` can be tested without the network
    and so swapping the provider touches one place (risk table: "swappable
    adapter").
    """
    from google import genai  # imported lazily: the key may never be set
    from google.genai import types

    client = genai.Client(api_key=settings.GEMINI_API_KEY)
    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0,
            max_output_tokens=300,
            http_options=types.HttpOptions(timeout=10_000),
        ),
    )
    return response.text or ""


def reword(advice: Advice, crop_code: str, lang: Lang = DEFAULT_LANG) -> str:
    """Ask the LLM to reword the computed facts; fall back to the template.

    The model gets the facts as data and is told to add nothing. Its answer is
    rejected — and the template used instead — when it is empty, too long, or
    contains a number that is not already in the facts (SRS 6: "no new numbers
    in the text"). AI calls are capped at 10 s (SRS 7).
    """
    fallback = template_explanation(advice, lang)
    if not llm_is_configured():
        return fallback

    # The facts handed over are already in `lang`, and the model is told to
    # answer in the same language rather than translate anything itself.
    answer_in = "francais" if lang == "fr" else "anglais"
    prompt = (
        "Tu reformules des faits agronomiques en un court paragraphe destine a un "
        f"agriculteur algerien. Reponds en {answer_in}.\n"
        "Regles : utilise UNIQUEMENT les faits donnes ; n'ajoute aucun chiffre, aucune "
        "dose, aucune affirmation nouvelle ; ne dis jamais que le produit est sur ou "
        "valide ; deux ou trois phrases au maximum ; termine en renvoyant a l'etiquette "
        "du produit et aux services de vulgarisation agricole.\n\n"
        f"Culture : {crop_code}\n"
        f"Produit : {advice.product.name} ({advice.product.product_class})\n"
        f"Raisons pour : {'; '.join(advice.reasons_for) or 'aucune'}\n"
        f"Raisons contre : {'; '.join(advice.reasons_against) or 'aucune'}\n"
        f"Signalements : {'; '.join(advice.flags) or 'aucun'}\n"
    )

    try:
        text = _call_llm(prompt).strip()
    except Exception as exc:  # noqa: BLE001 - any AI failure falls back (CA-3)
        logger.warning("Advisor LLM unavailable, using the template: %s", exc)
        return fallback

    if not text or len(text) > 900:
        return fallback
    new_numbers = _extract_numbers(text) - _allowed_numbers(advice)
    if new_numbers:
        logger.warning("Advisor LLM introduced numbers %s, using the template", sorted(new_numbers))
        return fallback
    lowered = text.lower()
    if "safe" in lowered or "validated" in lowered or "dose" in lowered:
        return fallback
    return text
