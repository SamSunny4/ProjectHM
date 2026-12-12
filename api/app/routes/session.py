"""Visitor and operator sessions."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response

from .. import auth
from ..models import SessionRequest

router = APIRouter(prefix="/session", tags=["session"])


@router.post("", summary="Start a visitor or operator session")
def start_session(body: SessionRequest, request: Request, response: Response) -> dict:
    settings = request.app.state.settings
    auth.check_origin(request)
    if body.role == "operator":
        key = request.client.host if request.client else "unknown"
        auth.verify_operator(settings, body.username or "", body.password or "", key)
    session = auth.create_session(request.app.state.store, body.role)
    response.set_cookie(
        auth.COOKIE,
        session["id"],
        httponly=True,
        samesite="lax",
        path="/",
        secure=False,
    )
    return {
        "role": session["role"],
        "visitorId": session["visitorId"],
        "csrfToken": session["csrf"],
        "demoData": True,
    }


@router.get("", summary="Restore the current session after a page reload")
def current_session(session: dict = Depends(auth.require_any)) -> dict:
    return {
        "role": session["role"],
        "visitorId": session["visitor_id"],
        "csrfToken": session["csrf"],
    }


@router.delete("", summary="Sign out and clear local tickets")
def end_session(request: Request, response: Response, session: dict = Depends(auth.require_any)) -> dict:
    auth.destroy_session(request.app.state.store, session["id"])
    response.delete_cookie(auth.COOKIE, path="/")
    return {"ok": True, "clearedTickets": True}
