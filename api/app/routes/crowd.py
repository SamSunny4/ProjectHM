"""Unified Crowd API routes: primary snapshot, sensor ingest, YOLO counting, ML forecast and geofencing."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Request

from .. import auth, clock
from ..errors import ApiError
from ..models import (
    CrowdIngestRequest,
    GeofencePingRequest,
    YoloFrameRequest,
    YoloSampleRequest,
)
from ..services import crowd, forecast, geofence, vision

router = APIRouter(prefix="/crowd", tags=["crowd"])


def _now(store):
    with store.read() as conn:
        return clock.demo_now(conn)


def _day(store, requested: str | None) -> str:
    if requested:
        try:
            date.fromisoformat(requested)
        except ValueError:
            raise ApiError(422, "invalid_date", "date must be YYYY-MM-DD") from None
        return requested
    with store.read() as conn:
        row = conn.execute("SELECT value FROM meta WHERE key='day1'").fetchone()
    return row["value"] if row else ""


@router.get("", summary="Normalized primary crowd record per attraction (anti-double-counting)")
def get_crowd(request: Request) -> dict:
    app = request.app
    return crowd.crowd_snapshot(app.state.store, app.state.cache, _now(app.state.store))


@router.get("/forecast", summary="Random Forest crowd forecasts for future booking slots")
def get_forecast(request: Request, date: str | None = None, placeId: str | None = None) -> dict:
    app = request.app
    day = _day(app.state.store, date)
    if not day:
        raise ApiError(503, "not_seeded", "run the reset command first")
    if placeId and placeId not in forecast.PLACE_INDEX:
        raise ApiError(422, "unknown_place", f"unknown placeId {placeId}")
    cache_key = f"forecast:{day}:{placeId or 'all'}"

    def produce() -> dict:
        with app.state.store.read() as conn:
            return forecast.forecast_for_day(conn, day, placeId)

    return app.state.cache.get(cache_key, produce)


@router.get("/{place_id}", summary="Primary crowd record plus auxiliary source diagnostics")
def get_crowd_place(place_id: str, request: Request) -> dict:
    app = request.app
    return crowd.place_diagnostics(app.state.store, place_id, _now(app.state.store))


@router.post("/ingest", summary="Ingest normalized computer vision, geofencing or forecast crowd reading")
def ingest_crowd(
    body: CrowdIngestRequest,
    request: Request,
    operator: dict = Depends(auth.require_operator),
) -> dict:
    app = request.app
    return crowd.record_observation(
        app.state.store,
        app.state.cache,
        place_id=body.placeId,
        count=body.count,
        capacity=body.capacity,
        source=body.source,
        confidence=body.confidence,
        estimated=body.estimated,
        details=body.details,
    )


@router.post("/yolo/sample", summary="Run people counting on the local sample garden video")
def run_yolo_sample(
    body: YoloSampleRequest,
    request: Request,
    operator: dict = Depends(auth.require_operator),
) -> dict:
    app = request.app
    with app.state.store.read() as conn:
        cfg = conn.execute("SELECT capacity FROM attraction_sources WHERE place_id=?", (body.placeId,)).fetchone()
    if cfg is None:
        raise ApiError(404, "not_found", f"attraction {body.placeId} not found")
    analysis = vision.analyze_sample_garden_video(app.state.settings.state_dir, capacity=int(cfg["capacity"]))
    ingested = crowd.record_observation(
        app.state.store,
        app.state.cache,
        place_id=body.placeId,
        count=analysis["estimatedCount"],
        capacity=int(cfg["capacity"]),
        source="computer_vision",
        confidence=analysis["confidence"],
        estimated=True,
        details={
            "detector": analysis["detector"],
            "framesAnalyzed": analysis["framesAnalyzed"],
            "rawDetections": analysis["rawDetections"],
            "zoneScale": analysis["zoneScale"],
            "videoSource": analysis["videoSource"],
        },
    )
    return {**analysis, **ingested}


@router.post("/yolo/frame", summary="Detect people in an uploaded webcam or camera frame")
def run_yolo_frame(
    body: YoloFrameRequest,
    request: Request,
    operator: dict = Depends(auth.require_operator),
) -> dict:
    app = request.app
    with app.state.store.read() as conn:
        cfg = conn.execute("SELECT capacity FROM attraction_sources WHERE place_id=?", (body.placeId,)).fetchone()
    if cfg is None:
        raise ApiError(404, "not_found", f"attraction {body.placeId} not found")
    analysis = vision.analyze_image_base64(body.imageBase64, capacity=int(cfg["capacity"]))
    ingested = crowd.record_observation(
        app.state.store,
        app.state.cache,
        place_id=body.placeId,
        count=analysis["estimatedCount"],
        capacity=int(cfg["capacity"]),
        source="computer_vision",
        confidence=analysis["confidence"],
        estimated=True,
        details={
            "detector": analysis["detector"],
            "framesAnalyzed": analysis["framesAnalyzed"],
            "rawDetections": analysis["rawDetections"],
            "zoneScale": analysis["zoneScale"],
            "videoSource": analysis["videoSource"],
        },
    )
    return {**analysis, **ingested}


@router.post("/geofence/ping", summary="Opt-in open-space GPS geofence check-in or simulator update")
def ping_geofence(
    body: GeofencePingRequest,
    request: Request,
    session: dict = Depends(auth.require_any),
) -> dict:
    app = request.app
    return geofence.process_ping(app.state.store, app.state.cache, session["id"], body)
