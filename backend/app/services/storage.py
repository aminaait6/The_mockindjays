"""File storage service — Supabase Storage behind a two-function interface.

Stubs for now (24h hackathon): both functions raise NotImplementedError so a
caller fails loudly instead of silently storing nothing. Implement against
SUPABASE_URL / SUPABASE_SERVICE_KEY (see app.core.config.settings) and the rest
of the codebase keeps working unchanged.

Used by the lab-test uploads (PDF d'analyse) and the listing photos.
"""

from __future__ import annotations

DEFAULT_SIGNED_URL_TTL = 3600  # seconds


def upload(bucket: str, path: str, data: bytes, content_type: str) -> str:
    """Store `data` in `bucket` at `path` and return the stored object path.

    Args:
        bucket: Supabase Storage bucket name, e.g. "lab-tests" or "listings".
        path: Object key inside the bucket, e.g. "batch-<uuid>/analyse.pdf".
        data: Raw file bytes.
        content_type: MIME type, e.g. "application/pdf" or "image/jpeg".

    Returns:
        The object path as stored, to persist on the owning row.

    Raises:
        NotImplementedError: until the Supabase client is wired up.
    """
    raise NotImplementedError("storage.upload: Supabase Storage not wired up yet")


def signed_url(bucket: str, path: str, expires_in: int = DEFAULT_SIGNED_URL_TTL) -> str:
    """Return a time-limited download URL for a private object.

    Args:
        bucket: Bucket holding the object.
        path: Object key returned by `upload`.
        expires_in: Lifetime of the URL in seconds.

    Returns:
        A signed HTTPS URL.

    Raises:
        NotImplementedError: until the Supabase client is wired up.
    """
    raise NotImplementedError("storage.signed_url: Supabase Storage not wired up yet")
