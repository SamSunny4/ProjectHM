"""Unified Crowd API routes: primary snapshot, sensor ingest, YOLO counting, ML forecast and geofencing."""

from __future__ import annotations

from datetime import date, datetime

from fastapi import APIRouter, Depends, Request

from .. import auth, clock
from ..config import IST
from ..errors import ApiError
from ..models import (
    CrowdFeedbackRequest,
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


def _day(requested: str | None) -> str:
    if requested:
        try:
            return date.fromisoformat(requested).isoformat()
        except ValueError:
            raise ApiError(422, "invalid_date", "date must be YYYY-MM-DD") from None
    return datetime.now(IST).date().isoformat()


@router.get("", summary="Normalized primary crowd record per attraction (anti-double-counting)")
def get_crowd(request: Request) -> dict:
    app = request.app
    snapshot = crowd.crowd_snapshot(app.state.store, app.state.cache, _now(app.state.store))
    return {**snapshot, "gpsCheckIns": geofence.check_in_counts(app.state.store)}


@router.get("/forecast", summary="Random Forest crowd forecasts for future booking slots")
def get_forecast(request: Request, date: str | None = None, placeId: str | None = None) -> dict:
    app = request.app
    forecast.history(app.state.store)
    day = _day(date)
    if placeId and placeId not in forecast.PLACE_INDEX:
        raise ApiError(422, "unknown_place", f"unknown placeId {placeId}")
    cache_key = f"forecast:{day}:{placeId or 'all'}"

    def produce() -> dict:
        with app.state.store.read() as conn:
            return forecast.forecast_for_day(conn, day, placeId)

    return app.state.cache.get(cache_key, produce)


@router.get("/feedback", summary="Post-sightseeing crowdness ratings and pending visits for the current user")
def get_crowd_feedback(request: Request) -> dict:
    session = auth.resolve(request)
    visitor_id = session["visitor_id"] if session else None
    return forecast.crowd_feedback_status(request.app.state.store, visitor_id)


@router.post("/feedback", summary="Rate actual crowdness after sightseeing and update the ML forecast model")
def post_crowd_feedback(
    body: CrowdFeedbackRequest,
    request: Request,
    session: dict = Depends(auth.require_any),
) -> dict:
    app = request.app
    return forecast.submit_crowd_feedback(app.state.store, app.state.cache, session, body)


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


@router.get("/geofence/status", summary="Current visitor GPS check-in")
def get_geofence_status(request: Request, session: dict = Depends(auth.require_visitor)) -> dict:
    return geofence.check_in_status(request.app.state.store, session["id"])


@router.post("/geofence/ping", summary="Opt-in outdoor GPS check-in or operator GPS demo update")
def ping_geofence(
    body: GeofencePingRequest,
    request: Request,
    session: dict = Depends(auth.require_any),
) -> dict:
    app = request.app
    if body.simulatedVisitors is not None:
        if session["role"] != "operator":
            raise ApiError(403, "forbidden", "Only operators can publish simulated GPS readings.")
        return geofence.publish_demo(app.state.store, app.state.cache, body)
    if session["role"] != "visitor":
        raise ApiError(403, "forbidden", "A visitor session is required to check in.")
    return geofence.process_ping(app.state.store, session["id"], body)
