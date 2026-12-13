"""Reservation and visitor wallet."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, Request

from .. import auth
from ..models import BookingRequest
from ..services import booking

router = APIRouter(tags=["booking"])


@router.post("/bookings", summary="Reserve a single ticket or a two-venue city pass")
def create_booking(
    body: BookingRequest,
    request: Request,
    session: dict = Depends(auth.require_authenticated_visitor),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
) -> dict:
    app = request.app
    return booking.create_booking(
        app.state.store,
        app.state.signer,
        session,
        body,
        idempotency_key,
        app.state.cache,
        app.state.metrics,
    )


@router.get("/me/bookings", summary="The current visitor's wallet")
def my_bookings(request: Request, session: dict = Depends(auth.require_any)) -> dict:
    app = request.app
    return booking.wallet(app.state.store, session["visitor_id"], app.state.signer)
