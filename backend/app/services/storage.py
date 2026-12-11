"""File storage — Supabase Storage when configured, a local folder otherwise.

Two functions, one interface. With `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`
set, objects go to Supabase Storage; without them they are written under
`backend/uploads/`, so the team can run the whole chain with no credentials
(the same fallback idea as the SQLite database).

Used by the laboratory report upload (PDF) and, later, the listing photos.

Limits come from SRS v2.0 section 7: images 5 MB, PDF 10 MB, allowed types
only. The caller enforces them with `check_pdf()` / `check_image()` before
handing bytes over.

The HTTP calls use `urllib` from the standard library on purpose: this module
must not add a runtime dependency.
"""

from __future__ import annotations

import json
import mimetypes
import re
import urllib.error
import urllib.request
from pathlib import Path

from app.core.config import settings

DEFAULT_SIGNED_URL_TTL = 3600  # seconds

#: SRS 7 — file size limits.
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_PDF_BYTES = 10 * 1024 * 1024

#: SRS 7 — allowed types.
PDF_CONTENT_TYPES = frozenset({"application/pdf"})
IMAGE_CONTENT_TYPES = frozenset({"image/jpeg", "image/png", "image/webp"})

#: Buckets this project writes to.
BUCKET_LAB_REPORTS = "lab-reports"
BUCKET_LISTINGS = "listings"

#: Where the local fallback writes. backend/app/services/storage.py -> backend/
LOCAL_ROOT = Path(__file__).resolve().parents[2] / "uploads"

_SAFE_SEGMENT = re.compile(r"[^A-Za-z0-9._-]+")

_HTTP_TIMEOUT = 15  # seconds


class StorageError(RuntimeError):
    """Raised when a file could not be stored or signed."""


def using_supabase() -> bool:
    """True when Supabase Storage is configured; False means the local folder."""
    return bool(settings.SUPABASE_URL.strip() and settings.SUPABASE_SERVICE_KEY.strip())


def safe_object_name(name: str, fallback: str = "file") -> str:
    """Make `name` safe to use as an object key segment."""
    cleaned = _SAFE_SEGMENT.sub("-", name.strip()).strip("-.")
    return cleaned[:120] or fallback


def check_pdf(data: bytes, content_type: str | None) -> None:
    """Validate a PDF upload: type then size, then the file's own signature.

    Raises:
        ValueError: with `"unsupported_type"` or `"too_large"` as its message,
            which the router maps to 415 or 413.
    """
    if (content_type or "").split(";")[0].strip().lower() not in PDF_CONTENT_TYPES:
        raise ValueError("unsupported_type")
    if len(data) > MAX_PDF_BYTES:
        raise ValueError("too_large")
    if not data.startswith(b"%PDF-"):
        # A declared type is not evidence; the magic bytes are.
        raise ValueError("unsupported_type")


def check_image(data: bytes, content_type: str | None) -> None:
    """Validate an image upload (SRS 7: 5 MB, JPEG/PNG/WebP only)."""
    if (content_type or "").split(";")[0].strip().lower() not in IMAGE_CONTENT_TYPES:
        raise ValueError("unsupported_type")
    if len(data) > MAX_IMAGE_BYTES:
        raise ValueError("too_large")


def upload(bucket: str, path: str, data: bytes, content_type: str) -> str:
    """Store `data` in `bucket` at `path` and return the stored object path.

    Args:
        bucket: Bucket name, e.g. "lab-reports" or "listings".
        path: Object key inside the bucket, e.g. "dz-2026-001/analyse.pdf".
        data: Raw file bytes, already validated by the caller.
        content_type: MIME type, e.g. "application/pdf".

    Returns:
        `"<bucket>/<path>"`, to persist on the owning row. Read it back with
        `signed_url()` or `local_path()`.

    Raises:
        StorageError: when the object could not be written.
    """
    key = f"{bucket}/{path.lstrip('/')}"
    if using_supabase():
        _supabase_upload(bucket, path, data, content_type)
        return key

    destination = LOCAL_ROOT / bucket / path.lstrip("/")
    try:
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
    except OSError as exc:  # pragma: no cover - filesystem failure
        raise StorageError(f"could not write {destination}: {exc}") from exc
    return key


def signed_url(bucket: str, path: str, expires_in: int = DEFAULT_SIGNED_URL_TTL) -> str:
    """Return a time-limited download URL for a private object.

    On the local fallback there is no HTTP server for `backend/uploads/`, so
    this returns the path the file *would* be served at (`/uploads/...`). Only
    the admin tooling needs it; no public endpoint exposes it today.
    """
    if using_supabase():
        return _supabase_signed_url(bucket, path, expires_in)
    return f"/uploads/{bucket}/{path.lstrip('/')}"


def local_path(key: str) -> Path:
    """Filesystem path of an object stored by the local fallback."""
    return LOCAL_ROOT / key.lstrip("/")


def delete(bucket: str, path: str) -> None:
    """Remove an object. Best effort: a missing object is not an error."""
    if using_supabase():
        _supabase_request("DELETE", f"/storage/v1/object/{bucket}/{path.lstrip('/')}")
        return
    target = LOCAL_ROOT / bucket / path.lstrip("/")
    target.unlink(missing_ok=True)


# --------------------------------------------------------------------------- #
# Supabase Storage (REST)
# --------------------------------------------------------------------------- #
def _supabase_request(
    method: str, route: str, body: bytes | None = None, content_type: str | None = None
) -> bytes:
    url = settings.SUPABASE_URL.rstrip("/") + route
    request = urllib.request.Request(url, data=body, method=method)
    request.add_header("Authorization", f"Bearer {settings.SUPABASE_SERVICE_KEY}")
    request.add_header("apikey", settings.SUPABASE_SERVICE_KEY)
    if content_type:
        request.add_header("Content-Type", content_type)
    try:
        with urllib.request.urlopen(request, timeout=_HTTP_TIMEOUT) as response:
            return response.read()
    except urllib.error.HTTPError as exc:  # pragma: no cover - needs Supabase
        detail = exc.read().decode("utf-8", "replace")[:300]
        raise StorageError(f"Supabase Storage {method} {route} -> {exc.code}: {detail}") from exc
    except urllib.error.URLError as exc:  # pragma: no cover - needs Supabase
        raise StorageError(f"Supabase Storage unreachable: {exc.reason}") from exc


def _supabase_upload(bucket: str, path: str, data: bytes, content_type: str) -> None:  # pragma: no cover
    route = f"/storage/v1/object/{bucket}/{path.lstrip('/')}"
    guessed = content_type or mimetypes.guess_type(path)[0] or "application/octet-stream"
    _supabase_request("POST", route, body=data, content_type=guessed)


def _supabase_signed_url(bucket: str, path: str, expires_in: int) -> str:  # pragma: no cover
    route = f"/storage/v1/object/sign/{bucket}/{path.lstrip('/')}"
    payload = json.dumps({"expiresIn": expires_in}).encode("utf-8")
    raw = _supabase_request("POST", route, body=payload, content_type="application/json")
    signed = json.loads(raw.decode("utf-8")).get("signedURL", "")
    if not signed:
        raise StorageError("Supabase Storage returned no signed URL")
    return settings.SUPABASE_URL.rstrip("/") + "/storage/v1" + signed
