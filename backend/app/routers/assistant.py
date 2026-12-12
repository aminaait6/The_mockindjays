"""POST /assistant/chat — the WasteToWorth assistant.

One endpoint, multipart so a farmer can attach a photo to the same turn.
The caller is the JWT's user: the body carries the conversation and nothing
else, no identifier of any kind, because a tool must never be able to read
another account's data on the model's say-so.

The assistant never answers 500. A missing key, a provider error, a timeout
or the rate limit all come back as a 200 with a polite French `reply` and an
`unavailable_reason`, so the chat panel degrades instead of breaking: every
answer it gives also exists on an ordinary page.
"""

from __future__ import annotations

import json

from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.ai import assistant
from app.core.deps import RequestLang, require_role
from app.core.enums import UserRole
from app.core.errors import ApiError, ErrorCode
from app.core.i18n import DEFAULT_LANG
from app.db.session import get_db
from app.models.core import User
from app.services import storage

router = APIRouter(prefix="/assistant", tags=["assistant"])


class CardOut(BaseModel):
    kind: str
    title: str
    subtitle: str | None = None
    indicative: bool = False
    href: str | None = None
    rows: list[dict] = Field(default_factory=list)
    fields: dict = Field(default_factory=dict)


class PendingActionOut(BaseModel):
    """An action the user has yet to confirm. Nothing is written server-side.

    The browser posts `payload` to the ordinary endpoint named by `type`
    (`create_offer` -> POST /offers, `create_order` -> POST /orders), so the
    usual validation, ownership and stock rules all still apply.
    """

    type: str
    payload: dict
    summary: str


class ChatOut(BaseModel):
    reply: str
    cards: list[CardOut] = Field(default_factory=list)
    pending_action: PendingActionOut | None = None
    unavailable_reason: str | None = None


def _parse_messages(raw: str) -> list[dict]:
    """The conversation, as a JSON array of {role, content}."""
    try:
        payload = json.loads(raw or "[]")
    except json.JSONDecodeError as exc:
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "messages doit être un tableau JSON de {role, content}",
            code=ErrorCode.VALIDATION_ERROR,
            en="messages must be a JSON array of {role, content}",
        ) from exc
    if not isinstance(payload, list):
        raise ApiError(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "messages doit être un tableau JSON de {role, content}",
            code=ErrorCode.VALIDATION_ERROR,
            en="messages must be a JSON array of {role, content}",
        )
    return [item for item in payload if isinstance(item, dict)]


@router.post("/chat", response_model=ChatOut)
async def chat(
    messages: str = Form(
        ...,
        description='Conversation as JSON: [{"role": "user", "content": "..."}]. '
        f"Last {assistant.MAX_MESSAGES} turns, "
        f"{assistant.MAX_MESSAGE_CHARS} characters each.",
    ),
    image: UploadFile | None = File(default=None, description="Optional photo, 5 MB max"),
    user: User = Depends(require_role(UserRole.farmer, UserRole.company)),
    db: Session = Depends(get_db),
    lang: RequestLang = DEFAULT_LANG,
) -> ChatOut:
    """Ask the assistant. Its tools depend on the caller's role."""
    if not assistant.rate_limit_ok(str(user.id)):
        reply = assistant.unavailable(assistant.REASON_RATE_LIMITED, lang)
        return ChatOut(**reply.as_dict())

    history = _parse_messages(messages)

    data: bytes | None = None
    content_type: str | None = None
    if image is not None and image.filename:
        data = await image.read()
        try:
            storage.check_image(data, image.content_type)
        except ValueError as exc:
            if str(exc) == "too_large":
                raise ApiError(
                    status.HTTP_413_CONTENT_TOO_LARGE,
                    "Image trop volumineuse (5 Mo maximum)",
                    code=ErrorCode.FILE_TOO_LARGE,
            en="Image too large (5 MB maximum)",
        ) from exc
            raise ApiError(
                status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                "Format d'image non pris en charge : JPEG, PNG ou WebP",
                code=ErrorCode.UNSUPPORTED_MEDIA_TYPE,
            en="Image format not supported: JPEG, PNG or WebP",
        ) from exc
        content_type = (image.content_type or "image/jpeg").split(";")[0].strip()

    result = assistant.run_chat(
        db, user, history, image=data, content_type=content_type, lang=lang
    )
    return ChatOut(**result.as_dict())
