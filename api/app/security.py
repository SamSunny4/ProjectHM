"""Server-side HMAC signing of opaque QR ticket tokens."""

from __future__ import annotations

import hashlib

from itsdangerous import BadSignature, URLSafeSerializer


class TicketSigner:
    def __init__(self, secret: str) -> None:
        self._serializer = URLSafeSerializer(secret, salt="roamiq-ticket-v1")

    def sign(self, payload: dict) -> str:
        return self._serializer.dumps(payload)

    def verify(self, token: str) -> dict | None:
        try:
            data = self._serializer.loads(token)
        except (BadSignature, ValueError, TypeError):
            return None
        return data if isinstance(data, dict) else None


def token_hash(token: str) -> str:
    """One-way fingerprint used in storage and logs (raw QR secrets never logged)."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def redact(value: str | None) -> str:
    if not value:
        return ""
    return f"sha256:{token_hash(value)[:12]}"
