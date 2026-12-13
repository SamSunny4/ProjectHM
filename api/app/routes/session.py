"""Visitor and operator sessions, user registration, and login."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response

from .. import auth
from ..errors import ApiError
from ..models import LoginRequest, RegisterRequest, SessionRequest

router = APIRouter(prefix="/session", tags=["session"])


def _secure_cookie(request: Request) -> bool:
    return request.url.scheme == "https" or request.app.state.settings.secure_cookies


def _issue_session_cookie(request: Request, response: Response, sid: str) -> None:
    response.set_cookie(
        auth.COOKIE,
        sid,
        httponly=True,
        samesite="lax",
        path="/",
        secure=_secure_cookie(request),
    )


@router.post("", summary="Start a visitor or operator session")
def start_session(body: SessionRequest, request: Request, response: Response) -> dict:
    settings = request.app.state.settings
    store = request.app.state.store
    auth.check_origin(request)
    key = request.client.host if request.client else "unknown"
    if body.role == "operator":
        auth.verify_operator(settings, body.username or "", body.password or "", key)
        session = auth.create_session(store, "operator")
        _issue_session_cookie(request, response, session["id"])
        return {
            "role": session["role"],
            "visitorId": session["visitorId"],
            "csrfToken": session["csrf"],
            "authenticated": True,
            "username": settings.operator_user,
            "displayName": "Operator",
            "demoData": True,
        }
    if body.role == "staff":
        staff = auth.verify_staff(store, settings, body.username or "", body.password or "", key)
        session = auth.create_session(store, staff["role"], visitor_id=staff["id"])
        _issue_session_cookie(request, response, session["id"])
        return {
            "role": session["role"],
            "visitorId": session["visitorId"],
            "csrfToken": session["csrf"],
            "authenticated": True,
            "username": staff["username"],
            "displayName": staff["displayName"],
            "demoData": True,
        }
    if body.username or body.password:
        user = auth.authenticate_user(store, settings, body.username or "", body.password or "", key)
        session = auth.create_session(store, user["role"], visitor_id=user["id"])
        _issue_session_cookie(request, response, session["id"])
        return {
            "role": session["role"],
            "visitorId": session["visitorId"],
            "csrfToken": session["csrf"],
            "authenticated": True,
            "username": user["username"],
            "displayName": user["displayName"],
            "demoData": True,
        }
    session = auth.create_session(store, body.role)
    _issue_session_cookie(request, response, session["id"])
    return {
        "role": session["role"],
        "visitorId": session["visitorId"],
        "csrfToken": session["csrf"],
        "authenticated": False,
        "username": None,
        "displayName": None,
        "demoData": True,
    }


@router.post("/register", summary="Register a user account and start an authenticated session")
def register_account(body: RegisterRequest, request: Request, response: Response) -> dict:
    settings = request.app.state.settings
    store = request.app.state.store
    auth.check_origin(request)
    existing = auth.resolve(request)
    guest_id = existing["visitor_id"] if existing and existing["role"] == "visitor" else None
    user = auth.register_user(
        store,
        settings,
        body.username,
        body.password,
        display_name=body.displayName,
        guest_visitor_id=guest_id,
    )
    if existing:
        auth.destroy_session(store, existing["id"])
    session = auth.create_session(store, user["role"], visitor_id=user["id"])
    _issue_session_cookie(request, response, session["id"])
    return {
        "role": session["role"],
        "visitorId": session["visitorId"],
        "csrfToken": session["csrf"],
        "authenticated": True,
        "username": user["username"],
        "displayName": user["displayName"],
        "demoData": True,
    }


@router.post("/login", summary="Sign in with a visitor username and password")
def login_account(body: LoginRequest, request: Request, response: Response) -> dict:
    settings = request.app.state.settings
    store = request.app.state.store
    auth.check_origin(request)
    key = request.client.host if request.client else "unknown"
    user = auth.authenticate_user(store, settings, body.username, body.password, key)
    if user["role"] == "staff":
        raise ApiError(
            403,
            "forbidden",
            "use Staff login (/staff) for scanner staff accounts",
        )
    existing = auth.resolve(request)
    if existing:
        auth.destroy_session(store, existing["id"])
    session = auth.create_session(store, user["role"], visitor_id=user["id"])
    _issue_session_cookie(request, response, session["id"])
    return {
        "role": session["role"],
        "visitorId": session["visitorId"],
        "csrfToken": session["csrf"],
        "authenticated": True,
        "username": user["username"],
        "displayName": user["displayName"],
        "demoData": True,
    }


@router.get("", summary="Restore the current session after a page reload")
def current_session(request: Request, session: dict = Depends(auth.require_any)) -> dict:
    return auth.session_view(request.app.state.store, session)


@router.delete("", summary="Sign out and clear local tickets")
def end_session(request: Request, response: Response, session: dict = Depends(auth.require_any)) -> dict:
    auth.destroy_session(request.app.state.store, session["id"])
    response.delete_cookie(auth.COOKIE, path="/", secure=_secure_cookie(request), httponly=True, samesite="lax")
    return {"ok": True, "clearedTickets": True}
