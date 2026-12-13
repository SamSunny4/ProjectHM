"""Tests for the unified crowd pipeline, anti-double-counting, YOLO counting, ML forecast and geofencing."""

from __future__ import annotations

import base64

import cv2
import numpy as np
from conftest import auth_visitor, mutate, role_client, slot_id
from test_booking import book


def test_unified_crowd_schema_and_provenance(env):
    r = env.client.get("/api/v1/crowd")
    assert r.status_code == 200, r.text
    body = r.json()
    records = {item["placeId"]: item for item in body["records"]}
    assert set(records) == {"napier", "gallery", "zoo", "palace"}

    napier = records["napier"]
    assert napier["count"] == 74
    assert napier["capacity"] == 100
    assert napier["occupancyPercent"] == 74
    assert napier["source"] == "qr_scan"
    assert napier["confidence"] == 1.0
    assert napier["estimated"] is False
    assert napier["dataClass"] == "measured"
    assert napier["timestamp"].endswith("Z")

    # Open/garden spaces begin on simulated fallback until CV or geofencing feeds arrive.
    assert records["zoo"]["source"] == "simulation"
    assert records["zoo"]["estimated"] is True
    assert records["zoo"]["dataClass"] == "simulated"
    assert records["palace"]["source"] == "simulation"
    assert records["palace"]["estimated"] is True


def test_anti_double_counting_preserves_primary_qr_source(env):
    visitor = auth_visitor(env)
    op = role_client(env, "operator")

    # Ingest overlapping computer_vision and geofencing signals for Napier.
    cv_resp = mutate(
        op,
        "POST",
        "/api/v1/crowd/ingest",
        json={"placeId": "napier", "count": 42, "source": "computer_vision", "confidence": 0.88},
    )
    assert cv_resp.status_code == 200, cv_resp.text
    assert cv_resp.json()["appliedToPrimary"] is False

    geo_resp = mutate(
        op,
        "POST",
        "/api/v1/crowd/ingest",
        json={"placeId": "napier", "count": 19, "source": "geofencing", "confidence": 0.75},
    )
    assert geo_resp.status_code == 200, geo_resp.text

    # Primary count remains 74 (never 74 + 42 + 19).
    records = {item["placeId"]: item for item in env.client.get("/api/v1/crowd").json()["records"]}
    assert records["napier"]["count"] == 74
    assert records["napier"]["source"] == "qr_scan"
    assert records["napier"]["estimated"] is False

    # Auxiliary sources remain visible in diagnostics without altering primary total.
    diag = env.client.get("/api/v1/crowd/napier").json()
    assert diag["antiDoubleCounting"] is True
    assert diag["primarySource"] == "qr_scan"
    assert diag["primary"]["count"] == 74
    assert diag["observationsBySource"]["computer_vision"]["count"] == 42
    assert diag["observationsBySource"]["geofencing"]["count"] == 19

    # Real QR entry moves Napier 74 -> 75 in both /crowd and /places.
    order = book(visitor, env.day1, "single", [slot_id(env, env.day1, "napier", "0")], "crowd-qr")
    token = order.json()["tickets"][0]["qrToken"]
    scan = mutate(op, "POST", "/api/v1/admin/scans", json={"token": token, "placeId": "napier", "direction": "entry"})
    assert scan.json()["accepted"] is True

    after_crowd = {item["placeId"]: item for item in env.client.get("/api/v1/crowd").json()["records"]}
    after_places = {item["id"]: item for item in env.client.get("/api/v1/places").json()["places"]}
    assert after_crowd["napier"]["count"] == 75
    assert after_places["napier"]["occupancy"] == 75


def test_yolo_sample_video_and_frame_analysis(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")

    # Visitor cannot trigger ingest or CV analysis.
    assert mutate(visitor, "POST", "/api/v1/crowd/yolo/sample", json={"placeId": "zoo"}).status_code == 403
    assert (
        mutate(
            visitor,
            "POST",
            "/api/v1/crowd/ingest",
            json={"placeId": "zoo", "count": 40, "source": "computer_vision", "confidence": 0.9},
        ).status_code
        == 403
    )

    sample = mutate(op, "POST", "/api/v1/crowd/yolo/sample", json={"placeId": "zoo"})
    assert sample.status_code == 200, sample.text
    data = sample.json()
    assert data["framesAnalyzed"] >= 2
    assert data["rawDetections"] >= 6
    assert data["annotatedImageBase64"].startswith("data:image/jpeg;base64,")
    assert data["primary"]["source"] == "computer_vision"
    assert data["primary"]["estimated"] is True
    assert data["primary"]["dataClass"] == "estimated"
    assert data["primary"]["count"] == data["estimatedCount"]

    # Check SQLite trigger recorded the crowd observation in crowd_change_log.
    with env.store.read() as conn:
        cdc_rows = conn.execute("SELECT * FROM crowd_change_log").fetchall()
    assert len(cdc_rows) >= 1
    assert cdc_rows[-1]["place_id"] == "zoo"
    assert cdc_rows[-1]["source"] == "computer_vision"

    # Single-frame upload endpoint also decodes and ingests cleanly.
    img = np.zeros((240, 320, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", img)
    assert ok
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")
    frame_res = mutate(op, "POST", "/api/v1/crowd/yolo/frame", json={"placeId": "zoo", "imageBase64": b64})
    assert frame_res.status_code == 200, frame_res.text
    assert frame_res.json()["framesAnalyzed"] == 1
    assert frame_res.json()["primary"]["source"] == "computer_vision"


def test_random_forest_forecast_and_smart_booking_agent(env):
    res = env.client.get(f"/api/v1/crowd/forecast?date={env.day1}")
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["model"]["algorithm"] == "RandomForestRegressor"
    assert body["model"]["trainedOn"] == "synthetic_historical_data"
    assert body["model"]["trainingSamples"] > 100
    assert len(body["forecasts"]) >= 8

    for item in body["forecasts"]:
        assert item["source"] == "prediction"
        assert item["estimated"] is True
        assert 0 <= item["occupancyPercent"] <= 100
        assert 0.5 <= item["confidence"] <= 1.0
        assert item["predictedWaitMin"] >= 5

    slots_body = env.client.get(f"/api/v1/slots?date={env.day1}").json()
    assert slots_body["agentRecommendation"] is not None
    assert slots_body["agentRecommendation"]["source"] == "prediction"
    assert slots_body["agentRecommendation"]["estimated"] is True
    assert "forecastOccupancyPercent" in slots_body["slots"][0]


def test_gps_geofencing_opt_in_and_out(env, monkeypatch):
    from app.services import geofence

    visitor = role_client(env, "visitor")
    other = role_client(env, "visitor")
    operator = role_client(env, "operator")
    url = "/api/v1/crowd/geofence/ping"
    status = "/api/v1/crowd/geofence/status"
    palace = {"placeId": "palace", "lng": 76.95810, "lat": 8.51068, "accuracy": 12}

    def check_ins():
        return env.client.get("/api/v1/crowd").json()["gpsCheckIns"]["byPlace"]

    assert check_ins() == {"palace": 0, "zoo": 0}
    for _ in range(2):
        assert mutate(visitor, "POST", url, json=palace).json()["inside"] is True
    assert check_ins() == {"palace": 1, "zoo": 0}
    assert visitor.get(status).json() == {"placeId": "palace"}
    assert other.get(status).json() == {"placeId": None}
    assert mutate(other, "POST", url, json=palace).json()["inside"] is True
    assert check_ins()["palace"] == 2

    # A second venue replaces the same session's previous check-in.
    zoo = {"placeId": "zoo", "lng": 76.95554, "lat": 8.51029, "accuracy": 12}
    assert mutate(visitor, "POST", url, json=zoo).json()["inside"] is True
    assert check_ins() == {"palace": 1, "zoo": 1}
    assert mutate(visitor, "POST", url, json={"placeId": "zoo", "optIn": False}).json()["inside"] is False
    assert check_ins() == {"palace": 1, "zoo": 0}

    # Live GPS participation is independent of the primary venue occupancy.
    palace_place = next(p for p in env.client.get("/api/v1/places").json()["places"] if p["id"] == "palace")
    assert palace_place["occupancy"] == 81
    assert palace_place["source"] == "simulation"
    demo = mutate(operator, "POST", url, json={"placeId": "palace", "simulatedVisitors": 62})
    assert demo.status_code == 200
    assert demo.json()["primary"]["dataClass"] == "simulated"
    assert check_ins()["palace"] == 1

    # Signing out ends a check-in immediately.
    assert mutate(visitor, "POST", url, json=zoo).json()["inside"] is True
    assert mutate(visitor, "DELETE", "/api/v1/session").status_code == 200
    assert check_ins()["zoo"] == 0

    # Expiry applies even while the primary crowd snapshot is cached.
    expiry = env.store.scalar("SELECT expires_at FROM geofence_pings WHERE place_id='palace'")
    monkeypatch.setattr(geofence.time, "time", lambda: expiry)
    assert check_ins() == {"palace": 0, "zoo": 0}
    assert other.get(status).json() == {"placeId": None}
