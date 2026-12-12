"""Protected operator controls, gate validation and metrics."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request

from .. import auth, clock
from ..models import CancelRequest, DayBlockRequest, ScanRequest, SlotPatch
from ..services import admin, scans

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
    operator: dict = Depends(auth.require_operator),
) -> dict:
    app = request.app
    return scans.run_scan(
        app.state.store,
        app.state.signer,
        app.state.cache,
        app.state.metrics,
        operator["visitor_id"],
        body,
    )


@router.get("/metrics", summary="Operational counters, latency and alert state")
def metrics(request: Request, operator: dict = Depends(auth.require_operator)) -> dict:
    app = request.app
    with app.state.store.read() as conn:
        now = clock.demo_now(conn)
    return admin.metrics_snapshot(app.state.store, app.state.cache, app.state.bus, app.state.metrics, now)
