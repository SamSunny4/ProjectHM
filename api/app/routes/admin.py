"""Protected operator controls, gate validation and metrics."""

from __future__ import annotations

import csv
import io
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field

from .. import auth, clock
from ..errors import ApiError
from ..models import CancelRequest, DayBlockRequest, ScanRequest, SlotPatch, StaffCreateRequest, StaffUpdateRequest
from ..services import admin, forecast, scans
from ..services.policy import RuleChange, rules

router = APIRouter(prefix="/admin", tags=["operator"])


@router.get("/bookings", summary="Search bookings by reference, venue, date, slot and status")
def search_bookings(
    request: Request,
    operator: dict = Depends(auth.require_operator),
    ref: str | None = None,
    placeId: str | None = None,
    date: str | None = None,
    slotId: str | None = None,
    status: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
) -> dict:
    app = request.app
    return admin.search_bookings(app.state.store, ref, placeId, date, slotId, status, limit)


@router.get("/bookings/{ref}", summary="Full booking detail with audit history")
def booking_detail(ref: str, request: Request, operator: dict = Depends(auth.require_operator)) -> dict:
    return admin.booking_detail(request.app.state.store, ref)


@router.patch("/slots/{slot_id}", summary="Block or resize one slot")
def patch_slot(
    slot_id: str, body: SlotPatch, request: Request, operator: dict = Depends(auth.require_operator)
) -> dict:
    app = request.app
    return admin.patch_slot(app.state.store, app.state.cache, slot_id, body, operator["visitor_id"])


@router.put("/places/{place_id}/days/{date}", summary="Block or reopen a whole venue date")
def put_day_block(
    place_id: str,
    date: str,
    body: DayBlockRequest,
    request: Request,
    operator: dict = Depends(auth.require_operator),
) -> dict:
    app = request.app
    return admin.set_day_block(app.state.store, app.state.cache, place_id, date, body, operator["visitor_id"])


@router.post("/bookings/{ref}/cancel", summary="Cancel an unused booking and release its seats")
def cancel_booking(
    ref: str,
    body: CancelRequest,
    request: Request,
    operator: dict = Depends(auth.require_operator),
) -> dict:
    app = request.app
    return admin.cancel_booking(app.state.store, app.state.cache, ref, body, operator["visitor_id"])


@router.post("/scans", summary="Validate an entry or exit QR code")
def scan(
    body: ScanRequest,
    request: Request,
    staff: dict = Depends(auth.require_scanner),
) -> dict:
    app = request.app
    return scans.run_scan(
        app.state.store,
        app.state.signer,
        app.state.cache,
        app.state.metrics,
        staff["visitor_id"],
        body,
    )


@router.get("/metrics", summary="Operational counters, latency and alert state")
def metrics(request: Request, staff: dict = Depends(auth.require_scanner)) -> dict:
    app = request.app
    with app.state.store.read() as conn:
        now = clock.demo_now(conn)
    return admin.metrics_snapshot(app.state.store, app.state.cache, app.state.bus, app.state.metrics, now)


@router.get("/audit", summary="Audit trail across bookings, slots and venue day blocks")
def list_audit(
    request: Request,
    operator: dict = Depends(auth.require_operator),
    target: str | None = None,
    action: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
) -> dict:
    return admin.audit_entries(request.app.state.store, target=target, action=action, limit=limit)


class VenueEvent(BaseModel):
    name: str = Field(min_length=1, max_length=80, pattern=r"\S")
    place_id: Literal["napier", "gallery", "zoo", "palace"]
    day: date
    start_min: int = Field(ge=0, lt=1440)
    end_min: int = Field(gt=0, le=1440)
    boost: int = Field(ge=1, le=40)


@router.get("/events")
def events(request: Request, operator: dict = Depends(auth.require_operator)):
    with request.app.state.store.read() as conn:
        return [dict(r) for r in conn.execute("SELECT * FROM venue_events ORDER BY day,start_min")]


def change_event(request, body, event_id=None):
    app = request.app
    with app.state.store.write() as (conn, _):
        if body:
            if body.end_min <= body.start_min:
                raise ApiError(422, "invalid_time", "End must be later on the same day (IST).")
            values = (body.name.strip(), body.place_id, body.day.isoformat(), body.start_min, body.end_min, body.boost)
            if event_id is None:
                cur = conn.execute(
                    "INSERT INTO venue_events(name,place_id,day,start_min,end_min,boost) VALUES (?,?,?,?,?,?)", values
                )
            else:
                cur = conn.execute(
                    "UPDATE venue_events SET name=?,place_id=?,day=?,start_min=?,end_min=?,boost=? WHERE id=?",
                    (*values, event_id),
                )
        else:
            cur = conn.execute("DELETE FROM venue_events WHERE id=?", (event_id,))
        if not cur.rowcount:
            raise ApiError(404, "unknown_event", "Event no longer exists")
    app.state.cache.invalidate("forecast:")
    app.state.cache.invalidate("slots:")
    return {"ok": True}


@router.post("/events")
def add_event(body: VenueEvent, request: Request, operator: dict = Depends(auth.require_operator)):
    return change_event(request, body)


@router.put("/events/{event_id}")
def update_event(event_id: int, body: VenueEvent, request: Request, operator: dict = Depends(auth.require_operator)):
    return change_event(request, body, event_id)


@router.delete("/events/{event_id}")
def remove_event(event_id: int, request: Request, operator: dict = Depends(auth.require_operator)):
    return change_event(request, None, event_id)


@router.get("/history.csv")
def download_history(request: Request, operator: dict = Depends(auth.require_operator)):
    store = request.app.state.store
    forecast.history(store)
    out = io.StringIO()
    writer = csv.writer(out)
    with store.read() as conn:
        info = forecast.model_metadata(conn)
        rows = conn.execute("SELECT * FROM synthetic_history ORDER BY day,place_id,hour")
        writer.writerow([col[0] for col in rows.description] + ["split"])
        for row in rows:
            writer.writerow(
                [
                    *row,
                    "archive"
                    if row[0] < info["since"]
                    else "train"
                    if row[0] < info["validationFrom"]
                    else "validation",
                ]
            )
    return Response(
        out.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=synthetic-history.csv"},
    )


@router.get("/booking-settings")
def booking_settings(request: Request, operator: dict = Depends(auth.require_operator)) -> dict:
    with request.app.state.store.read() as conn:
        days = [row["day"] for row in conn.execute("SELECT DISTINCT day FROM slots ORDER BY day")]
        return {"rules": rules(conn), "inventoryDays": days}


@router.put("/booking-settings")
def save_booking_settings(body: RuleChange, request: Request, operator: dict = Depends(auth.require_operator)) -> dict:
    state = request.app.state
    return admin.save_rules(state.store, state.cache, body, operator["visitor_id"])


@router.get("/staff", summary="List scanner staff accounts")
def list_staff(request: Request, operator: dict = Depends(auth.require_operator)) -> dict:
    return admin.list_staff(request.app.state.store)


@router.post("/staff", summary="Create a scanner-level staff account")
def create_staff(
    body: StaffCreateRequest,
    request: Request,
    operator: dict = Depends(auth.require_operator),
) -> dict:
    state = request.app.state
    return admin.create_staff(state.store, state.settings, body, operator["visitor_id"])


@router.patch("/staff/{staff_id}", summary="Enable, disable, or update a scanner staff account")
def update_staff(
    staff_id: str,
    body: StaffUpdateRequest,
    request: Request,
    operator: dict = Depends(auth.require_operator),
) -> dict:
    return admin.update_staff(request.app.state.store, staff_id, body, operator["visitor_id"])
