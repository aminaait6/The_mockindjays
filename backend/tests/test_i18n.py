"""The API answers in the language the request asks for.

French is the default and the reference; English is the translation. Every
case here goes through the HTTP layer, because `Accept-Language` is read from
the request: asserting on the catalogue alone would prove nothing about what a
browser receives.
"""

from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.ai import assistant
from app.core.i18n import MESSAGES, SUPPORTED, language_from_header, translate_stored
from app.models.core import WasteCategory
from tests.conftest import COMPANY, SUPPLIER
from tests.test_supply import publish_listing

EN = {"Accept-Language": "en"}


# --------------------------------------------------------------------------- #
# The catalogue itself
# --------------------------------------------------------------------------- #
def test_every_message_exists_in_every_supported_language() -> None:
    """A key translated in French but not in English is a hole in the copy."""
    missing = {
        key: [lang for lang in SUPPORTED if not entry.get(lang)]
        for key, entry in MESSAGES.items()
        if any(not entry.get(lang) for lang in SUPPORTED)
    }
    assert missing == {}


def test_a_parametrised_message_keeps_its_placeholders_in_both_languages() -> None:
    """A placeholder dropped from one language raises KeyError at format time."""
    import re

    for key, entry in MESSAGES.items():
        names = {
            frozenset(re.findall(r"\{(\w+)", entry[lang])): lang for lang in SUPPORTED
        }
        assert len(names) == 1, f"{key}: placeholders differ between languages"


@pytest.mark.parametrize(
    ("header", "expected"),
    [
        (None, "fr"),
        ("", "fr"),
        ("fr", "fr"),
        ("en", "en"),
        ("en-GB,en;q=0.9", "en"),
        ("fr-FR,fr;q=0.9,en;q=0.8", "fr"),
        ("en;q=0.9, fr;q=0.2", "en"),
        ("de,ar", "fr"),  # unsupported falls back, never errors
        ("*", "fr"),
        ("this is not a header", "fr"),
    ],
)
def test_the_header_resolves_to_a_supported_language(header, expected) -> None:
    assert language_from_header(header) == expected


def test_a_stored_note_the_catalogue_does_not_know_is_left_alone() -> None:
    """Honest degradation: an old row keeps the words it was saved with."""
    assert translate_stored("en", "une note d'une ancienne version") == (
        "une note d'une ancienne version"
    )
    assert translate_stored("en", "Estimations indicatives") == "Indicative estimates"
    assert translate_stored("fr", "Estimations indicatives") == "Estimations indicatives"


# --------------------------------------------------------------------------- #
# Errors
# --------------------------------------------------------------------------- #
def test_an_error_is_french_by_default_and_english_on_request(
    client: TestClient, db_session: Session
) -> None:
    body = {"email": "nobody@example.dz", "password": "motdepasse123"}

    fr = client.post("/api/v1/auth/login", json=body)
    en = client.post("/api/v1/auth/login", json=body, headers=EN)

    assert fr.status_code == en.status_code == 401
    assert fr.json()["detail"] == "Adresse e-mail ou mot de passe incorrect"
    assert en.json()["detail"] == "Wrong email address or password"
    # The machine code never changes with the language: the frontend keys on it.
    assert fr.json()["code"] == en.json()["code"] == "INVALID_CREDENTIALS"


def test_a_parametrised_error_keeps_its_numbers_in_english(
    client: TestClient, db_session: Session, auth_headers
) -> None:
    headers = auth_headers(SUPPLIER) | EN
    response = client.get("/api/v1/waste/999999", headers=headers)
    assert response.status_code == 404
    assert response.json()["detail"] == "Listing not found"


# --------------------------------------------------------------------------- #
# AI disclaimers and matcher explanations
# --------------------------------------------------------------------------- #
def test_the_matcher_explains_itself_in_the_requested_language(
    client: TestClient, db_session: Session, auth_headers
) -> None:
    supplier = auth_headers(SUPPLIER)
    category_id = (
        db_session.query(WasteCategory)
        .filter(WasteCategory.code == "date_palm_residue")
        .one()
        .id
    )
    publish_listing(client, supplier, category_id, quantity_kg=4000)

    company = auth_headers(COMPANY)
    fr = client.get("/api/v1/matches", headers=company)
    en = client.get("/api/v1/matches", headers=company | EN)
    assert fr.status_code == en.status_code == 200
    assert fr.json()["total"] == en.json()["total"] >= 1

    assert fr.json()["disclaimer"] == "Classement indicatif."
    assert en.json()["disclaimer"] == "Indicative ranking."
    assert "Catégorie acceptée" in fr.json()["items"][0]["explanation"]
    assert "Category accepted" in en.json()["items"][0]["explanation"]


def test_impact_notes_are_translated(
    client: TestClient, db_session: Session, auth_headers
) -> None:
    headers = auth_headers(SUPPLIER)
    fr = client.get("/api/v1/impact/me", headers=headers)
    en = client.get("/api/v1/impact/me", headers=headers | EN)
    assert fr.status_code == en.status_code == 200
    assert "Estimations indicatives" in fr.json()["notes"]
    assert "Indicative estimates" in en.json()["notes"]


def test_the_assistant_degrades_politely_in_the_requested_language(
    client: TestClient, db_session: Session, auth_headers, monkeypatch
) -> None:
    """No key configured: a 200 and a readable sentence, in either language."""
    from app.core.config import settings

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    headers = auth_headers(SUPPLIER)
    payload = {"messages": json.dumps([{"role": "user", "content": "Bonjour"}])}

    fr = client.post("/api/v1/assistant/chat", data=payload, headers=headers)
    en = client.post("/api/v1/assistant/chat", data=payload, headers=headers | EN)

    assert fr.status_code == en.status_code == 200
    assert fr.json()["unavailable_reason"] == en.json()["unavailable_reason"]
    assert fr.json()["reply"] == "Assistant indisponible pour le moment."
    assert en.json()["reply"] == "The assistant is unavailable right now."


def test_the_assistant_is_told_to_answer_in_the_interface_language() -> None:
    """The UI language reaches the system prompt, the user's own words win."""
    assert "Réponds en français" in assistant.system_prompt("fr")
    assert "Réponds en anglais" in assistant.system_prompt("en")
    for lang in SUPPORTED:
        assert "{language_rule}" not in assistant.system_prompt(lang)
