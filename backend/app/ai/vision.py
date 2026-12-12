"""Photo pre-classification of waste (IA-1, SRS v2.0 sections 10.3 and 10.11).

A photo suggests a category. It does not give composition or moisture, so the
farmer's confirmation is mandatory and every result carries a disclaimer.

Safeguards implemented (IA-1, CA-3):
    - confidence below `CONFIDENCE_THRESHOLD` raises `needs_verification`
    - a category the platform does not know is dropped, not invented
    - **any** failure (no API key, network blocked from Algeria, malformed
      JSON, timeout) returns a result with `needs_verification: true` instead
      of an error, so the farmer can still publish with manual entry
    - no number other than the confidence ever comes from the model

The result dictionary is the shape of SRS 10.11 and is stored verbatim in
`waste_listings.ai_result`.
"""

from __future__ import annotations

import json
import logging
from typing import Any

from app.core.config import settings
from app.core.i18n import DEFAULT_LANG, Lang, t

logger = logging.getLogger(__name__)

#: Below this confidence the result must be verified by a human (IA-1).
CONFIDENCE_THRESHOLD = 0.6

#: Seconds; SRS 7 caps an AI call at 10 s, then falls back to manual entry.
AI_TIMEOUT_SECONDS = 10

#: The French wording, kept as a module constant because the seed and the
#: tests read it. `app.core.i18n` holds this string and its English twin.
DISCLAIMER = t(DEFAULT_LANG, "vision.disclaimer")
UNAVAILABLE_CONDITION = t(DEFAULT_LANG, "vision.unavailable")

#: Returned when the model is unavailable, so the UI can tell the two apart.
FALLBACK_REASON_NO_KEY = "ai_not_configured"
FALLBACK_REASON_ERROR = "ai_unavailable"

_PROMPT = """You classify a photo of agricultural waste from an Algerian farm.

Answer with ONE JSON object and nothing else, with exactly these keys:
  "category_code": one of {codes}, or null if none fits
  "confidence": a number between 0 and 1
  "visible_condition": a short phrase IN FRENCH on what is visible (dryness,
                       soil, mould)
  "contamination_visible": true or false, for plastic, glass, metal or other foreign matter
  "suggested_pathways": a list of at most two short strings IN FRENCH, each
                        ending with "(procede a valider)"

Rules: judge only what the photo shows. Never state composition, moisture, C/N
or any quantity. If you are unsure, lower the confidence rather than guessing a
category. Every string you return that a person will read must be in French.
"""


def empty_result(
    reason: str = FALLBACK_REASON_ERROR, lang: Lang = DEFAULT_LANG
) -> dict[str, Any]:
    """The result returned when no classification could be made (CA-3).

    A 200 with `needs_verification: true`, never an error: the listing must
    remain publishable with manual entry.
    """
    return {
        "category_code": None,
        "confidence": 0.0,
        "visible_condition": t(lang, "vision.unavailable"),
        "contamination_visible": False,
        "needs_verification": True,
        "suggested_pathways": [],
        "disclaimer": t(lang, "vision.disclaimer"),
        "unavailable_reason": reason,
    }


def ai_is_configured() -> bool:
    return bool(settings.GEMINI_API_KEY.strip())


def classify_waste(
    image: bytes,
    content_type: str,
    allowed_categories: list[str],
    lang: Lang = DEFAULT_LANG,
) -> dict[str, Any]:
    """Pre-classify a waste photo. Never raises.

    Args:
        image: Raw image bytes, already validated by `storage.check_image`.
        content_type: MIME type of the image.
        allowed_categories: Category codes from `waste_categories`; the model
            may only answer with one of these.

    Returns:
        The SRS 10.11 result dictionary. On any failure, `empty_result()` with
        `needs_verification: true`.
    """
    if not ai_is_configured():
        logger.info("Photo classification skipped: no Gemini API key configured")
        return empty_result(FALLBACK_REASON_NO_KEY, lang)

    prompt = _PROMPT.format(codes=", ".join(sorted(allowed_categories)) or "no known category")
    try:
        raw = _call_llm(prompt, image, content_type)
        payload = _parse_json(raw)
    except Exception as exc:  # noqa: BLE001 - any failure falls back (CA-3)
        logger.warning("Photo classification unavailable: %s", exc)
        return empty_result(FALLBACK_REASON_ERROR, lang)

    return normalise_result(payload, allowed_categories, lang)


def normalise_result(
    payload: dict[str, Any], allowed_categories: list[str], lang: Lang = DEFAULT_LANG
) -> dict[str, Any]:
    """Validate a model answer into the SRS 10.11 shape.

    An unknown category, a missing confidence or a confidence below the
    threshold all end up as `needs_verification: true`.
    """
    allowed = set(allowed_categories)

    code = payload.get("category_code")
    code = str(code).strip() if isinstance(code, (str, int)) else None
    unknown_category = False
    if not code or code not in allowed:
        unknown_category = code is not None and code != ""
        code = None

    try:
        confidence = float(payload.get("confidence"))
    except (TypeError, ValueError):
        confidence = 0.0
    confidence = round(min(1.0, max(0.0, confidence)), 2)
    if code is None:
        # No usable category: a confidence on nothing would be misleading.
        confidence = 0.0

    condition = payload.get("visible_condition")
    condition = str(condition).strip()[:200] if condition else None

    contamination = bool(payload.get("contamination_visible", False))

    pathways_raw = payload.get("suggested_pathways")
    if not isinstance(pathways_raw, (list, tuple)):
        pathways_raw = []
    pathways = [str(item).strip()[:120] for item in pathways_raw if str(item).strip()][:2]

    needs_verification = (
        code is None or confidence < CONFIDENCE_THRESHOLD or contamination or unknown_category
    )

    result: dict[str, Any] = {
        "category_code": code,
        "confidence": confidence,
        "visible_condition": condition or t(lang, "vision.unavailable"),
        "contamination_visible": contamination,
        "needs_verification": needs_verification,
        "suggested_pathways": pathways,
        "disclaimer": t(lang, "vision.disclaimer"),
    }
    if unknown_category:
        result["unavailable_reason"] = "unknown_category_suggested"
    return result


def _parse_json(raw: str) -> dict[str, Any]:
    """Parse the model's answer, tolerating a ```json fence around it."""
    text = (raw or "").strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.lower().startswith("json"):
            text = text[4:]
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        raise ValueError("no JSON object in the model answer")
    payload = json.loads(text[start : end + 1])
    if not isinstance(payload, dict):
        raise ValueError("the model answer is not a JSON object")
    return payload


def _call_llm(prompt: str, image: bytes, content_type: str) -> str:
    """One Gemini call at temperature 0, JSON output, capped at 10 s.

    Kept as its own function so `classify_waste()` can be tested without the
    network, and so swapping the provider touches one place (risk table:
    "swappable adapter").
    """
    from google import genai  # imported lazily: the key may never be set
    from google.genai import types

    client = genai.Client(api_key=settings.GEMINI_API_KEY)
    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=[
            types.Part.from_bytes(data=image, mime_type=content_type),
            prompt,
        ],
        config=types.GenerateContentConfig(
            temperature=0,
            response_mime_type="application/json",
            max_output_tokens=400,
            http_options=types.HttpOptions(timeout=AI_TIMEOUT_SECONDS * 1000),
        ),
    )
    return response.text or ""
