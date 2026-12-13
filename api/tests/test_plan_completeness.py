"""Tests covering plan completeness: JetStream CDC recovery, ML features, geofence polygons, auth, audit, and worker."""

from __future__ import annotations

import asyncio
import base64
import json
from types import SimpleNamespace

import cv2
import numpy as np
from conftest import auth_visitor, mutate, role_client, slot_id
from fastapi.testclient import TestClient
from test_scans import _book_napier, _scan

from app import auth
from app.bus import EventBus
from app.main import flush_cdc_once
from app.metrics import Metrics
from app.services import geofence


class _FakeMsg:
    def __init__(self, data: bytes) -> None:
        self.data = data
        self.acked = False

    async def ack(self) -> None:
        self.acked = True


class _FakeJetStream:
    def __init__(self, fail_publish: bool = False) -> None:
        self.fail_publish = fail_publish
        self.streams: list[tuple[str, list[str]]] = []
        self.published: list[tuple[str, bytes]] = []
        self.callbacks: list = []
        self.messages: list[_FakeMsg] = []

    async def add_stream(self, name: str, subjects: list[str]) -> None:
        self.streams.append((name, subjects))

    async def publish(self, subject: str, payload: bytes) -> dict:
        if self.fail_publish:
            raise ConnectionError("broker paused")
        self.published.append((subject, payload))
        msg = _FakeMsg(payload)
        self.messages.append(msg)
        for cb in list(self.callbacks):
            await cb(msg)
        return {"stream": "ROAMIQ", "seq": len(self.published)}

    async def subscribe(self, subject: str, durable: str = "", cb=None):
        if cb is not None:
            self.callbacks.append(cb)
        return SimpleNamespace(subject=subject, durable=durable, unsubscribe=self._noop)

    async def _noop(self) -> None:
        return None


class _FakeNatsClient:
    def __init__(self, js: _FakeJetStream) -> None:
        self._js = js
        self.closed = False

    def jetstream(self) -> _FakeJetStream:
        return self._js

    async def close(self) -> None:
        self.closed = True


def test_jetstream_cdc_recovery_and_consumer_replay(env):
    visitor = auth_visitor(env)
    op = role_client(env, "operator")

    # 1. Start with broker offline -> writes still commit locally to change_log & crowd_change_log (published=0).
    bus = EventBus(nats_url="nats://127.0.0.1:4222", subject="roamiq.occupancy")

    async def failing_factory(_url: str):
        raise ConnectionRefusedError("nats down")

    assert asyncio.run(bus.connect(client_factory=failing_factory)) is False
    assert bus.mode == "memory-only"

    ticket = _book_napier(env, visitor)
    assert _scan(op, ticket["qrToken"]).json()["accepted"] is True
    assert (
        mutate(
            op,
            "POST",
            "/api/v1/crowd/ingest",
            json={"placeId": "zoo", "count": 64, "source": "computer_vision", "confidence": 0.91},
        ).status_code
        == 200
    )

    with env.store.read() as conn:
        assert conn.execute("SELECT COUNT(*) FROM change_log WHERE published=0").fetchone()[0] == 1
        assert conn.execute("SELECT COUNT(*) FROM crowd_change_log WHERE published=0").fetchone()[0] >= 1

    # 2. Broker comes online -> flush_cdc_once reconnects, publishes, awaits ack, marks published=1,
    #    and the JetStream consumer emits a public SSE refresh signal without changing occupancy.
    fake_js = _FakeJetStream()

    async def live_factory(_url: str):
        return _FakeNatsClient(fake_js)

    sse_queue, _ = bus.subscribe()
    flushed = asyncio.run(flush_cdc_once(env.store, bus, client_factory=live_factory))
    assert flushed >= 2
    assert bus.mode == "nats-jetstream"
    assert bus.published >= 2
    assert bus.consumed >= 2
    assert all(m.acked for m in fake_js.messages)

    with env.store.read() as conn:
        assert conn.execute("SELECT COUNT(*) FROM change_log WHERE published=0").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM crowd_change_log WHERE published=0").fetchone()[0] == 0

    sse_events = []
    while not sse_queue.empty():
        sse_events.append(json.loads(sse_queue.get_nowait()))
    assert any(e.get("via") == "jetstream" and e.get("placeId") == "napier" for e in sse_events)
    assert any(e.get("via") == "jetstream" and e.get("placeId") == "zoo" for e in sse_events)

    # Occupancy remained exactly 75 (no double counting).
    places = {p["id"]: p for p in env.client.get("/api/v1/places").json()["places"]}
    assert places["napier"]["occupancy"] == 75

    # 3. If broker pauses again during publish, rows remain unpublished (published=0) until recovery.
    fake_js.fail_publish = True
    visitor2 = auth_visitor(env)
    ticket2 = _book_napier(env, visitor2, index="0")
    assert _scan(op, ticket2["qrToken"]).json()["accepted"] is True
    assert asyncio.run(flush_cdc_once(env.store, bus, client_factory=live_factory)) == 0
    assert bus.mode == "memory-only"
    with env.store.read() as conn:
        assert conn.execute("SELECT COUNT(*) FROM change_log WHERE published=0").fetchone()[0] == 1

    asyncio.run(bus.close())


def test_ml_features_pass_suggestions_and_forecast_cache_invalidation(env):
    slots_res = env.client.get(f"/api/v1/slots?date={env.day1}").json()
    assert slots_res["passSuggestion"] is not None
    assert slots_res["passSuggestion"]["totalPaise"] == 13000
    assert slots_res["passSuggestion"]["waitMin"] == 10  # 13:00 napier (5) + 14:30 gallery (5)
    assert slots_res["agentPassRecommendation"] is not None
    assert slots_res["agentPassRecommendation"]["source"] == "prediction"
    assert slots_res["agentPassRecommendation"]["estimated"] is True

    forecast_before = env.client.get(f"/api/v1/crowd/forecast?date={env.day1}").json()
    assert set(forecast_before["model"]["features"]) == {
        "placeIndex",
        "istHour",
        "dayOfWeek",
        "slotStartMin",
        "baselineTrend",
        "recentOccupancy",
        "isWeekend",
        "temperatureC",
        "rainMM",
        "holiday",
        "eventPct",
        "historicalHourMean",
    }
    zoo_before = [f["count"] for f in forecast_before["forecasts"] if f["placeId"] == "zoo"]

    # Push a high live CV reading into zoo -> invalidates forecast cache & shifts forecast upward.
    op = role_client(env, "operator")
    mutate(
        op,
        "POST",
        "/api/v1/crowd/ingest",
        json={"placeId": "zoo", "count": 92, "source": "computer_vision", "confidence": 0.9},
    )
    forecast_after = env.client.get(f"/api/v1/crowd/forecast?date={env.day1}").json()
    zoo_after = [f["count"] for f in forecast_after["forecasts"] if f["placeId"] == "zoo"]
    assert sum(zoo_after) != sum(zoo_before)


def test_geofence_polygon_boundary_and_no_raw_coordinates_stored(env):
    visitor = role_client(env, "visitor")
    assert geofence.point_in_polygon(76.95810, 8.51068, geofence.GEOFENCE_ZONES["palace"]["polygon"]) is True
    assert geofence.point_in_polygon(76.94000, 8.48000, geofence.GEOFENCE_ZONES["palace"]["polygon"]) is False

    url = "/api/v1/crowd/geofence/ping"
    fix = {"placeId": "palace", "lng": 76.95810, "lat": 8.51068, "accuracy": 10}
    for payload, code in [
        ({"placeId": "palace"}, "gps_required"),
        ({**fix, "accuracy": 200}, "gps_accuracy"),
        ({**fix, "lng": 76.9571, "lat": 8.5094}, "gps_boundary"),
        ({**fix, "placeId": "napier"}, "geofence_unsupported"),
        ({**fix, "simulatedVisitors": 70}, "forbidden"),
    ]:
        response = mutate(visitor, "POST", url, json=payload)
        assert response.status_code == (403 if code == "forbidden" else 422)
        assert response.json()["code"] == code
    assert env.store.scalar("SELECT COUNT(*) FROM geofence_pings") == 0

    inside = mutate(visitor, "POST", url, json=fix)
    assert inside.status_code == 200
    assert inside.json()["inside"] is True
    assert inside.json()["zoneMode"] == "polygon"

    # Verify raw personal coordinates are absent from SQLite and public API responses.
    with env.store.read() as conn:
        cols = [r["name"] for r in conn.execute("PRAGMA table_info(geofence_pings)").fetchall()]
        assert "lng" not in cols and "lat" not in cols
        assert conn.execute("SELECT COUNT(*) FROM crowd_observations").fetchone()[0] == 0
    crowd_text = env.client.get("/api/v1/crowd").text
    assert "76.9581" not in crowd_text

    outside = mutate(visitor, "POST", url, json={**fix, "lng": 76.94, "lat": 8.48})
    assert outside.status_code == 200
    assert outside.json()["inside"] is False
    assert env.store.scalar("SELECT COUNT(*) FROM geofence_pings") == 0


def test_metrics_rejection_alert_expires_after_window():
    m = Metrics(window_seconds=60, threshold=3)
    m.scan(False, 1.0, at=100.0)
    m.scan(False, 1.0, at=110.0)
    assert m.snapshot(at=115.0)["rejectionAlert"] is False
    m.scan(False, 1.0, at=120.0)
    snap = m.snapshot(at=125.0)
    assert snap["rejectionAlert"] is True
    assert snap["rejectionsLast60s"] == 3
    # Once the 60s window passes, the alert clears automatically even without new scans.
    expired = m.snapshot(at=185.0)
    assert expired["rejectionsLast60s"] == 0
    assert expired["rejectionAlert"] is False


def test_operator_cannot_book_bad_origin_throttling_and_admin_audit(env):
    op = role_client(env, "operator")
    visitor = role_client(env, "visitor")

    # Operator session cannot reserve visitor tickets.
    op_book = mutate(
        op,
        "POST",
        "/api/v1/bookings",
        json={"product": "single", "slotIds": [slot_id(env, env.day1, "napier", "0")]},
        headers={"Idempotency-Key": "op-cannot-book"},
    )
    assert op_book.status_code == 403
    assert op_book.json()["code"] == "forbidden"

    # Cross-origin POST is rejected.
    bad_origin = env.client.post(
        "/api/v1/session",
        json={"role": "visitor"},
        headers={"Origin": "https://evil.example"},
    )
    assert bad_origin.status_code == 403
    assert bad_origin.json()["code"] == "bad_origin"

    # Admin audit endpoint enforces operator access and exposes slot/day/booking history.
    assert env.client.get("/api/v1/admin/audit").status_code == 401
    assert visitor.get("/api/v1/admin/audit").status_code == 403

    sid = slot_id(env, env.day1, "napier", "0")
    mutate(op, "PATCH", f"/api/v1/admin/slots/{sid}", json={"blocked": True, "reason": "sensor check"})
    mutate(op, "PUT", f"/api/v1/admin/places/gallery/days/{env.day1}", json={"blocked": True, "reason": "cleaning"})

    audit = op.get("/api/v1/admin/audit?action=slot_updated").json()
    assert audit["count"] == 1
    assert audit["entries"][0]["target"] == sid
    assert audit["entries"][0]["reason"] == "sensor check"
    assert audit["entries"][0]["before"]["blocked"] is False
    assert audit["entries"][0]["after"]["blocked"] is True

    # Sign-in throttling locks out after 5 consecutive failures.
    try:
        for _ in range(5):
            r = env.client.post(
                "/api/v1/session",
                json={"role": "operator", "username": "admin", "password": "wrong"},
            )
            assert r.status_code == 401
        throttled = env.client.post(
            "/api/v1/session",
            json={"role": "operator", "username": "admin", "password": "wrong"},
        )
        assert throttled.status_code == 429
        assert throttled.json()["code"] == "signin_throttled"
    finally:
        with auth._attempts_lock:
            auth._attempts.clear()


def test_yolo_invalid_image_and_worker_http_ingest(env, monkeypatch):
    op = role_client(env, "operator")
    bad = mutate(
        op,
        "POST",
        "/api/v1/crowd/yolo/frame",
        json={"placeId": "zoo", "imageBase64": "not-valid-base64!!!"},
    )
    assert bad.status_code == 422
    assert bad.json()["code"] == "invalid_image"

    # Also test invalid decoded image bytes.
    raw_bad = base64.b64encode(b"not-a-jpeg").decode("ascii")
    bad2 = mutate(
        op,
        "POST",
        "/api/v1/crowd/yolo/frame",
        json={"placeId": "zoo", "imageBase64": raw_bad},
    )
    assert bad2.status_code == 422

    # Exercise yolo_worker.ingest_via_api routed through TestClient to the live FastAPI app.
    from scripts import yolo_worker

    def test_client(**kwargs):
        kwargs.pop("base_url", None)
        kwargs.pop("timeout", None)
        return TestClient(env.app, **kwargs)

    monkeypatch.setattr(yolo_worker.httpx, "Client", test_client)
    res = yolo_worker.ingest_via_api(
        "http://testserver",
        env.settings.operator_user,
        env.settings.operator_password,
        {
            "placeId": "zoo",
            "count": 28,
            "source": "computer_vision",
            "confidence": 0.87,
            "estimated": True,
            "details": {"detector": "opencv-hog-pedestrian"},
        },
    )
    assert res["accepted"] is True
    assert res["primary"]["count"] == 28
    assert res["primary"]["source"] == "computer_vision"
    # Verify non-empty synthetic frame works cleanly too.
    img = np.zeros((200, 200, 3), dtype=np.uint8)
    cv2.rectangle(img, (80, 40), (110, 160), (200, 200, 200), -1)
    ok, buf = cv2.imencode(".jpg", img)
    assert ok
    b64 = "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii")
    frame_res = mutate(op, "POST", "/api/v1/crowd/yolo/frame", json={"placeId": "zoo", "imageBase64": b64})
    assert frame_res.status_code == 200
