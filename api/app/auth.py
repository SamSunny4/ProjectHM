"""Server-issued sessions, role checks, CSRF and sign-in throttling."""

from __future__ import annotations

import hmac
import secrets
import threading
import time

from fastapi import Request

from .errors import ApiError

COOKIE = "roamiq_sid"
MUTATING = {"POST", "PUT", "PATCH", "DELETE"}
_attempts: dict[str, tuple[int, float]] = {}
_attempts_lock = threading.Lock()


def create_session(store, role: str, visitor_id: str | None = None) -> dict:
    sid = secrets.token_urlsafe(24)
    csrf = secrets.token_urlsafe(24)
    visitor_id = visitor_id or f"v-{secrets.token_hex(8)}"
    with store.write() as (conn, _):
        conn.execute(
            "INSERT INTO sessions(id,role,visitor_id,csrf,created_at) VALUES(?,?,?,?,?)",
            (sid, role, visitor_id, csrf, time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())),
        )
    return {"id": sid, "csrf": csrf, "visitorId": visitor_id, "role": role}


def resolve(request: Request):
    sid = request.cookies.get(COOKIE)
    if not sid:
        return None
    store = request.app.state.store
    with store.read() as conn:
        row = conn.execute("SELECT * FROM sessions WHERE id=?", (sid,)).fetchone()
    return dict(row) if row is not None else None


def check_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if origin and origin not in request.app.state.settings.allowed_origins:
        raise ApiError(403, "bad_origin", "cross-origin state changes are not allowed")


def _check_csrf(request: Request, session: dict | None) -> None:
    if request.method not in MUTATING:
        return
    check_origin(request)
    if session is None:
        return  # sign-in itself is exempt; role checks still apply
    supplied = request.headers.get("x-csrf-token", "")
    if not supplied or not hmac.compare_digest(supplied, session["csrf"]):
        raise ApiError(403, "csrf_failed", "missing or invalid CSRF token")


def require(request: Request, role: str | None = None) -> dict:
    session = resolve(request)
    if session is None:
        raise ApiError(401, "unauthorized", "a valid session is required")
    if role == "operator" and session["role"] != "operator":
        raise ApiError(403, "forbidden", "operator role required")
    if role == "visitor" and session["role"] != "visitor":
        raise ApiError(403, "forbidden", "visitor role required")
    _check_csrf(request, session)
    return session


def verify_operator(settings, username: str, password: str, client_key: str) -> None:
    """Constant-time credential check with a small in-process lockout."""
    now = time.monotonic()
    with _attempts_lock:
        failures, until = _attempts.get(client_key, (0, 0.0))
        if until > now:
            raise ApiError(429, "signin_throttled", "too many failed sign-in attempts")
    valid = hmac.compare_digest(username, settings.operator_user) and hmac.compare_digest(
        password, settings.operator_password
    )
    if not valid:
        with _attempts_lock:
            failures, _ = _attempts.get(client_key, (0, 0.0))
            failures += 1
            lock_until = now + 60 if failures >= 5 else 0.0
            _attempts[client_key] = (failures, lock_until)
        raise ApiError(401, "unauthorized", "invalid operator credentials")
    with _attempts_lock:
        _attempts.pop(client_key, None)


def require_operator(request: Request) -> dict:
    """FastAPI dependency: role checks run before request-body validation."""
    return require(request, role="operator")


def require_visitor(request: Request) -> dict:
    return require(request, role="visitor")


def require_any(request: Request) -> dict:
    return require(request)


def destroy_session(store, sid: str | None) -> None:
    if not sid:
        return
    with store.write() as (conn, _):
        conn.execute("DELETE FROM sessions WHERE id=?", (sid,))
