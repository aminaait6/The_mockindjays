"""The language a response is written in.

The API returns strings a person reads: an AI disclaimer, an impact note, a
matcher explanation, an error message. The frontend sends `Accept-Language` on
every request, so those strings come back in the language the interface is in.

French is the default and the reference. English is the only other language
supported; anything else falls back to French rather than erroring, because a
language header is a preference, not a requirement.

How a string gets translated:

  - **Errors** carry their own English twin. `ApiError(..., en=...)` stores it
    and the handlers in `app.main` pick one. A site that passes no `en` answers
    in French in both languages, which is a gap in the copy, not a failure.
  - **Engine strings** are looked up here by symbolic name: `t(lang, "key")`,
    or `t(lang, "key").format(...)` when a number goes in it. The engines take
    a `lang` argument that defaults to French, so a caller that has no request
    to read a header from keeps working.
"""

from __future__ import annotations

from typing import Literal

Lang = Literal["fr", "en"]

DEFAULT_LANG: Lang = "fr"
SUPPORTED: tuple[Lang, ...] = ("fr", "en")


def language_from_header(accept_language: str | None) -> Lang:
    """The best supported language named by an `Accept-Language` header.

    Quality values are honoured, so `en;q=0.9, fr;q=0.2` is English, and a tag
    with a region (`en-GB`) matches its language. Anything unparsable or
    unsupported gives French.

    Args:
        accept_language: The raw header, or None when it is absent.

    Returns:
        "fr" or "en".
    """
    if not accept_language:
        return DEFAULT_LANG
    best: tuple[float, Lang] | None = None
    for part in accept_language.split(","):
        token, _, params = part.strip().partition(";")
        tag = token.strip().lower()
        if not tag:
            continue
        quality = 1.0
        for param in params.split(";"):
            key, _, value = param.strip().partition("=")
            if key.strip() == "q":
                try:
                    quality = float(value)
                except ValueError:
                    quality = 0.0
        language = tag.split("-")[0]
        if language == "*":
            continue
        if language not in SUPPORTED:
            continue
        if best is None or quality > best[0]:
            best = (quality, language)  # type: ignore[assignment]
    return best[1] if best is not None else DEFAULT_LANG


#: Engine strings, by symbolic name. French first, because French is written
#: at the point of use and English is the translation of it.
MESSAGES: dict[str, dict[Lang, str]] = {
    # --- AI disclaimers (SRS 6, business rule 13.10) ---
    "advisor.disclaimer": {
        "fr": "Suggestion à vérifier. Aucune dose : suivez l'étiquette.",
        "en": "Suggestion to check. No dose given: follow the label.",
    },
    "advisor.no_dose": {
        "fr": "Aucune dose : suivez l'étiquette.",
        "en": "No dose given: follow the label.",
    },
    "advisor.flag_lab_not_verified": {
        "fr": "PV de laboratoire non vérifié",
        "en": "Lab report not verified",
    },
    "advisor.flag_crop_unverified": {
        "fr": "Données de culture non vérifiées",
        "en": "Crop reference data not verified",
    },
    "advisor.flag_soil_unknown": {
        "fr": "valeurs du sol inconnues : recommandation moins précise",
        "en": "soil values unknown: less precise recommendation",
    },
    "advisor.flag_salinity_risk": {
        "fr": "risque de salinité pour cette culture",
        "en": "salinity risk for this crop",
    },
    "advisor.n_enough": {
        "fr": "Teneur en azote conforme aux besoins de cette culture",
        "en": "Nitrogen content matches what this crop needs",
    },
    "advisor.n_partial_for": {
        "fr": "Apport partiel en azote",
        "en": "Partial nitrogen supply",
    },
    "advisor.n_partial_against": {
        "fr": "Ne couvre pas a lui seul les besoins en azote de cette culture",
        "en": "Does not cover this crop's nitrogen needs on its own",
    },
    "advisor.n_low": {
        "fr": "Faible teneur en azote : ne remplace pas un engrais azote",
        "en": "Low nitrogen content: not a replacement for a nitrogen fertilizer",
    },
    "advisor.om_high": {
        "fr": "Apport important en matière organique",
        "en": "Large organic matter input",
    },
    "advisor.om_poor_soil": {
        "fr": "Apport en matière organique adapté à un sol pauvre",
        "en": "Organic matter input suited to a poor soil",
    },
    "advisor.om_medium": {
        "fr": "Apport modéré en matière organique",
        "en": "Moderate organic matter input",
    },
    "advisor.om_low": {
        "fr": "Peu de matière organique : effet limité sur la structure du sol",
        "en": "Little organic matter: limited effect on soil structure",
    },
    "advisor.ph_alkaline_on_alkaline": {
        "fr": "Produit alcalin sur un sol déjà alcalin",
        "en": "Alkaline product on an already alkaline soil",
    },
    "advisor.ph_alkaline_on_acid": {
        "fr": "Produit legerement alcalin, utile sur un sol acide",
        "en": "Slightly alkaline product, useful on an acid soil",
    },
    "advisor.ec_high": {
        "fr": "Conductivité électrique de {ec} dS/m élevée pour cette culture",
        "en": "Electrical conductivity of {ec} dS/m is high for this crop",
    },
    "advisor.ec_ok": {
        "fr": "Salinité compatible avec cette culture",
        "en": "Salinity compatible with this crop",
    },
    "advisor.lab_unverified_reason": {
        "fr": "PV de laboratoire non vérifié : composition à confirmer",
        "en": "Lab report not verified: composition to be confirmed",
    },
    "advisor.no_benefit": {
        "fr": "{product} : aucun avantage net pour cette culture.",
        "en": "{product}: no clear benefit for this crop.",
    },
    "advisor.however": {
        "fr": "En revanche, {reason}.",
        "en": "On the other hand, {reason}.",
    },
    "advisor.lab_pending_sentence": {
        "fr": "Son PV de laboratoire n'est pas encore vérifié.",
        "en": "Its lab report is not verified yet.",
    },
    "vision.disclaimer": {
        "fr": "Composition et humidité à confirmer par un laboratoire.",
        "en": "Composition and moisture to be confirmed by a lab.",
    },
    "vision.unavailable": {
        "fr": "Photo non analysée",
        "en": "Photo not analysed",
    },
    "planner.disclaimer": {
        "fr": "Indicatif. Validation en laboratoire requise.",
        "en": "Indicative. Lab validation required.",
    },
    "planner.unverified_reference": {
        "fr": "Données de référence non vérifiées",
        "en": "Reference data not verified",
    },
    "planner.no_targets": {
        "fr": "Aucune plage cible pour ce procédé",
        "en": "No target range for this process",
    },
    "planner.cn_out_of_range": {
        "fr": "Rapport C/N hors de la plage cible",
        "en": "C/N ratio outside the target range",
    },
    "planner.moisture_out_of_range": {
        "fr": "Humidité hors de la plage cible",
        "en": "Moisture outside the target range",
    },
    "planner.blocked": {
        "fr": (
            "Vérification humaine requise : matière marquée inconnue ou avec "
            "contamination visible"
        ),
        "en": (
            "Human check required: material marked unknown or with visible "
            "contamination"
        ),
    },
    # --- Matcher (SRS 10.4) ---
    "matches.disclaimer": {
        "fr": "Classement indicatif.",
        "en": "Indicative ranking.",
    },
    "matcher.flag_position_unknown": {
        "fr": "position inconnue : distance non vérifiée",
        "en": "location unknown: distance not checked",
    },
    "matcher.flag_needs_verification": {
        "fr": "classification photo à vérifier",
        "en": "photo classification to check",
    },
    "matcher.flag_contamination": {
        "fr": "contamination visible signalée",
        "en": "visible contamination reported",
    },
    "matcher.category_accepted": {
        "fr": "Catégorie acceptée",
        "en": "Category accepted",
    },
    "matcher.distance_unknown": {
        "fr": "distance non vérifiée (position inconnue)",
        "en": "distance not checked (location unknown)",
    },
    "matcher.close": {
        "fr": "proche de votre site",
        "en": "close to your site",
    },
    "matcher.in_radius": {
        "fr": "dans votre rayon",
        "en": "within your radius",
    },
    "matcher.above_minimum": {
        "fr": "quantité supérieure à votre minimum",
        "en": "quantity above your minimum",
    },
    "matcher.available_now": {
        "fr": "disponible dès maintenant",
        "en": "available now",
    },
    "matcher.available_from": {
        "fr": "disponible à partir du {date}",
        "en": "available from {date}",
    },
    "matcher.cluster": {
        "fr": (
            "Collecte groupée possible : {count} annonces de {category} "
            "totalisant {total:g} kg dans un rayon de {radius:g} km."
        ),
        "en": (
            "Shared collection possible: {count} listings of {category} "
            "totalling {total:g} kg within {radius:g} km."
        ),
    },
    # --- Impact notes (SRS 11, business rules 13.11 to 13.14) ---
    "impact.indicative": {
        "fr": "Estimations indicatives",
        "en": "Indicative estimates",
    },
    "impact.disposal_declarative": {
        "fr": "Mode d'élimination déclaré, non vérifié",
        "en": "Disposal method declared, not verified",
    },
    "impact.no_substitution": {
        "fr": "Substitution non calculée : composition non vérifiée",
        "en": "Substitution not calculated: composition not verified",
    },
    "impact.no_product_mass": {
        "fr": "Substitution non calculée : aucun produit publié pour ce lot",
        "en": "Substitution not calculated: no product published for this batch",
    },
    "impact.no_factor": {
        "fr": "Transport non calculé : facteur d'émission absent",
        "en": "Transport not calculated: emission factor missing",
    },
    "impact.no_distance": {
        "fr": "Transport non calculé : distance inconnue",
        "en": "Transport not calculated: distance unknown",
    },
    "impact.no_data": {
        "fr": "Aucune transaction terminée enregistrée pour cette période.",
        "en": "No completed transaction recorded for this period.",
    },
    "impact.anonymised": {
        "fr": (
            "Les wilayas de moins de {min} contributeurs ne sont pas affichées, "
            "pour qu'aucun agriculteur ne soit identifiable."
        ),
        "en": (
            "Wilayas with fewer than {min} contributors are not shown, so that no "
            "farmer can be identified."
        ),
    },
    # --- The chat assistant ---
    "assistant.unavailable": {
        "fr": "Assistant indisponible pour le moment.",
        "en": "The assistant is unavailable right now.",
    },
    "assistant.rate_limited": {
        "fr": "Trop de questions. Réessayez dans quelques minutes.",
        "en": "Too many questions. Try again in a few minutes.",
    },
    "assistant.ask": {
        "fr": "Posez votre question : je peux consulter vos données.",
        "en": "Ask your question: I can look at your data.",
    },
    "assistant.out_of_rounds": {
        "fr": "Voici ce que j'ai trouvé. Dites-moi si vous voulez affiner.",
        "en": "Here is what I found. Tell me if you want to narrow it down.",
    },
}


def t(lang: Lang, key: str) -> str:
    """The string `key` in `lang`, falling back to French.

    A key that does not exist is a programming mistake, so it raises rather
    than returning the key itself: a message id leaking onto a farmer's screen
    is worse than a 500 in a test.
    """
    entry = MESSAGES[key]
    return entry.get(lang) or entry[DEFAULT_LANG]


#: French string -> message key, for text that was stored in French and is
#: read back later. Built once; `MESSAGES` is not mutated after import.
_BY_FRENCH: dict[str, str] = {entry["fr"]: key for key, entry in MESSAGES.items()}


def translate_stored(lang: Lang, text: str) -> str:
    """Translate a string that was written to the database in French.

    Impact notes are computed once, when the transaction completes, and stored
    on the row; they cannot be recomputed in the reader's language. Those that
    came from this catalogue are recognised by their French wording and
    swapped. Anything else is returned unchanged, which is the honest answer:
    a note the catalogue does not know stays in the language it was saved in.
    """
    if lang == DEFAULT_LANG:
        return text
    key = _BY_FRENCH.get(text)
    return t(lang, key) if key else text
