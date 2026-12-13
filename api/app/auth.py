"""Server-issued sessions, role checks, CSRF and sign-in throttling."""

from __future__ import annotations

import hashlib
import hmac
import secrets
import sqlite3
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


def require(request: Request, role: str | tuple[str, ...] | None = None) -> dict:
    session = resolve(request)
    if session is None:
        raise ApiError(401, "unauthorized", "a valid session is required")
    if role is not None:
        allowed = (role,) if isinstance(role, str) else role
        if session["role"] not in allowed:
            raise ApiError(403, "forbidden", f"{' or '.join(allowed)} role required")
    if session["role"] == "staff":
        with request.app.state.store.read() as conn:
            row = conn.execute("SELECT active FROM users WHERE id=?", (session["visitor_id"],)).fetchone()
        if row is None or not int(row["active"]):
            destroy_session(request.app.state.store, session["id"])
            raise ApiError(401, "unauthorized", "staff account is disabled")
    _check_csrf(request, session)
    return session


def verify_staff(store, settings, username: str, password: str, client_key: str) -> dict:
    """Authenticate an active scanner staff member (rejects admin and visitor accounts)."""
    matched = authenticate_user(store, settings, username, password, client_key)
    if matched["role"] == "operator":
        raise ApiError(403, "forbidden", "use Admin login (/operator) for administrator accounts")
    if matched["role"] != "staff":
        raise ApiError(403, "forbidden", "scanner staff credentials required")
    return matched


def verify_scanner(store, settings, username: str, password: str, client_key: str) -> dict:
    return verify_staff(store, settings, username, password, client_key)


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


def require_scanner(request: Request) -> dict:
    """Allow both full operators and scanner-level staff."""
    return require(request, role=("operator", "staff"))


def require_visitor(request: Request) -> dict:
    return require(request, role="visitor")


def require_authenticated_visitor(request: Request) -> dict:
    """Require a visitor session backed by a registered user account."""
    session = require_visitor(request)
    with request.app.state.store.read() as conn:
        user = conn.execute("SELECT id FROM users WHERE id=?", (session["visitor_id"],)).fetchone()
    if user is None:
        raise ApiError(401, "auth_required", "sign in or register to book tickets")
    return session


def require_any(request: Request) -> dict:
    return require(request)


def session_fingerprint(sid: str) -> str:
    return hashlib.sha256(sid.encode("utf-8")).hexdigest()[:24]


def destroy_session(store, sid: str | None) -> None:
    if not sid:
        return
    with store.write() as (conn, _):
        conn.execute("DELETE FROM geofence_pings WHERE session_hash=?", (session_fingerprint(sid),))
        conn.execute("DELETE FROM sessions WHERE id=?", (sid,))


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, salt_hex, digest_hex = stored.split("$", 2)
        if scheme != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(digest_hex)
    except (ValueError, TypeError):
        return False
    actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=len(expected))
    return hmac.compare_digest(actual, expected)


def register_user(
    store,
    settings,
    username: str,
    password: str,
    display_name: str | None = None,
    guest_visitor_id: str | None = None,
) -> dict:
    clean_username = username.strip()
    if clean_username.lower() == settings.operator_user.lower():
        raise ApiError(409, "username_taken", "that username is already taken")
    clean_name = (display_name or "").strip() or clean_username
    user_id = f"u-{secrets.token_hex(8)}"
    pw_hash = hash_password(password)
    created_at = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

    try:
        with store.write() as (conn, _):
            conn.execute(
                "INSERT INTO users(id,username,display_name,role,password_hash,created_at) VALUES(?,?,?,?,?,?)",
                (user_id, clean_username, clean_name, "visitor", pw_hash, created_at),
            )
            if guest_visitor_id and guest_visitor_id.startswith("v-"):
                conn.execute(
                    "UPDATE bookings SET visitor_id=? WHERE visitor_id=?",
                    (user_id, guest_visitor_id),
                )
    except sqlite3.IntegrityError:
        raise ApiError(409, "username_taken", "an account with that username already exists") from None

    return {
        "id": user_id,
        "username": clean_username,
        "displayName": clean_name,
        "role": "visitor",
    }


def authenticate_user(store, settings, username: str, password: str, client_key: str) -> dict:
    now = time.monotonic()
    with _attempts_lock:
        failures, until = _attempts.get(client_key, (0, 0.0))
        if until > now:
            raise ApiError(429, "signin_throttled", "too many failed sign-in attempts")

    clean_username = username.strip()
    user_row = None
    with store.read() as conn:
        user_row = conn.execute(
            "SELECT id, username, display_name, role, active, password_hash FROM users WHERE username=?",
            (clean_username,),
        ).fetchone()

    matched: dict | None = None
    if user_row is not None and verify_password(password, user_row["password_hash"]):
        if "active" in user_row.keys() and not int(user_row["active"]):
            raise ApiError(403, "account_disabled", "this staff account has been disabled")
        matched = {
            "id": user_row["id"],
            "username": user_row["username"],
            "displayName": user_row["display_name"],
            "role": user_row["role"],
        }
    elif hmac.compare_digest(clean_username, settings.operator_user) and hmac.compare_digest(
        password, settings.operator_password
    ):
        matched = {
            "id": f"op-{settings.operator_user}",
            "username": settings.operator_user,
            "displayName": "Operator",
            "role": "operator",
        }

    if matched is None:
        with _attempts_lock:
            failures, _ = _attempts.get(client_key, (0, 0.0))
            failures += 1
            lock_until = now + 60 if failures >= 5 else 0.0
            _attempts[client_key] = (failures, lock_until)
        raise ApiError(401, "unauthorized", "invalid username or password")

    with _attempts_lock:
        _attempts.pop(client_key, None)
    return matched


def session_view(store, session: dict) -> dict:
    visitor_id = session["visitor_id"]
    with store.read() as conn:
        user = conn.execute(
            "SELECT username, display_name, role FROM users WHERE id=?",
            (visitor_id,),
        ).fetchone()
    if user is not None:
        return {
            "role": user["role"],
            "visitorId": visitor_id,
            "csrfToken": session["csrf"],
            "authenticated": True,
            "username": user["username"],
            "displayName": user["display_name"],
        }
    if session["role"] == "operator":
        return {
            "role": "operator",
            "visitorId": visitor_id,
            "csrfToken": session["csrf"],
            "authenticated": True,
            "username": "operator",
            "displayName": "Operator",
        }
    return {
        "role": session["role"],
        "visitorId": visitor_id,
        "csrfToken": session["csrf"],
        "authenticated": False,
        "username": None,
        "displayName": None,
    }
