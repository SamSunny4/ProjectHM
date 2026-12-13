"""B5–B8: refresh bus, SSE surface, cache expiry and reset reproducibility."""

from __future__ import annotations

import time

from conftest import auth_visitor, role_client
from test_scans import _book_napier, _scan

from app.cache import MemoryCache
from app.security import redact
from app.seed import reset


def test_refresh_bus_delivers_accepted_scan(env):
    visitor = auth_visitor(env)
    op = role_client(env, "operator")
    ticket = _book_napier(env, visitor)
    queue, subject = env.app.state.bus.subscribe()
    assert subject == "roamiq.occupancy"
    assert _scan(op, ticket["qrToken"]).json()["accepted"] is True
    assert queue.qsize() == 1
    payload = queue.get_nowait()
    assert "refresh" in payload and "napier" in payload


def test_sse_endpoint_is_public(env):
    with env.client.stream("GET", "/api/v1/events") as response:
        assert response.status_code == 200
        assert response.headers["content-type"].startswith("text/event-stream")
        assert next(response.iter_lines()).startswith(": connected")


def test_cache_expires(env):
    cache = MemoryCache(ttl=0.01)
    calls = []
    for _ in range(2):
        cache.get("k", lambda: calls.append(1) or "value")
    assert cache.stats()["hits"] == 1
    time.sleep(0.03)
    cache.get("k", lambda: calls.append(1) or "value")
    assert len(calls) == 2


def test_walk_cache_key_follows_guide_version(env):
    first = env.client.get("/api/v1/walk").json()["version"]
    walk = __import__("app.walk", fromlist=["import_walk"])
    doc = env.client.get("/api/v1/walk").json()
    doc["version"] = first + "-changed"
    walk.import_walk(env.settings, doc)
    assert env.client.get("/api/v1/walk").json()["version"] == first + "-changed"


def test_reset_is_byte_for_byte_reproducible(env):
    def snapshot():
        places = env.client.get("/api/v1/places").json()["places"]
        slots = env.client.get(f"/api/v1/slots?date={env.day1}").json()["slots"]
        return (
            [(p["id"], p["occupancy"], p["capacity"], p["level"]) for p in places],
            [(s["id"], s["allocated"], s["remaining"], s["status"]) for s in slots],
        )

    first = snapshot()
    reset(env.settings, env.store)
    env.app.state.cache.invalidate()
    second = snapshot()
    assert first == second


def test_health_reports_simulated_clock(env):
    response = env.client.get("/health")
    assert response.status_code == 200
    assert response.json()["demoNow"].endswith("Z")


def test_qr_secrets_are_redacted():
    token = "SAMPLE-napier-secret"
    fingerprint = redact(token)
    assert fingerprint.startswith("sha256:")
    assert token not in fingerprint
