"""Map and slot read models."""

from __future__ import annotations

from fastapi import APIRouter, Request

from .. import clock
from ..errors import ApiError
from ..services import places

router = APIRouter(tags=["explore"])


def _now(store) -> object:
    with store.read() as conn:
        return clock.demo_now(conn)


def _day(store, requested: str | None) -> str:
    if requested:
        try:
            from datetime import date

            date.fromisoformat(requested)
        except ValueError:
            raise ApiError(422, "invalid_date", "date must be YYYY-MM-DD") from None
        return requested
    with store.read() as conn:
        row = conn.execute("SELECT value FROM meta WHERE key='day1'").fetchone()
    return row["value"] if row else ""


@router.get("/places", summary="Crowd levels for the three landmarks")
def get_places(request: Request) -> dict:
    app = request.app
    return places.places_snapshot(app.state.store, app.state.cache, _now(app.state.store))


@router.get("/slots", summary="Timed inventory and eligible city-pass pairs")
def get_slots(request: Request, date: str | None = None) -> dict:
    app = request.app
    day = _day(app.state.store, date)
    if not day:
        raise ApiError(503, "not_seeded", "run the reset command first")
    return places.slots_snapshot(app.state.store, app.state.cache, day, _now(app.state.store))
