"""B4: walk import/validation, six- and seven-track builds, cache behaviour."""

from __future__ import annotations

import copy

import pytest
from conftest import role_client

from app import walk
from app.errors import ApiError


def test_walk_contract(env):
    body = env.client.get("/api/v1/walk").json()
    assert isinstance(body["version"], str) and body["version"]
    assert body["routeUrl"] == "/map/walk.geojson"
    assert [s["id"] for s in body["stops"]] == ["napier", "gallery", "palace"]
    for stop in body["stops"]:
        assert set(stop["tracks"]) == {"en-IN", "ml-IN"}
        for locale, track in stop["tracks"].items():
            assert track["transcript"].strip()
            assert track["baseUrl"].startswith("/guide/audio/")
            assert "demoUrl" not in track or (stop["id"] == "napier" and locale == "ml-IN")


def test_six_track_manifest_imports_and_serves(env):
    manifest = copy.deepcopy(env.client.get("/api/v1/walk").json())
    manifest["version"] = "test-six"
    manifest["stops"][0]["tracks"]["ml-IN"].pop("demoUrl", None)
    walk.import_walk(env.settings, manifest)
    env.app.state.cache.invalidate("walk")
    served = env.client.get("/api/v1/walk").json()
    assert served["version"] == "test-six"
    assert "demoUrl" not in served["stops"][0]["tracks"]["ml-IN"]


def test_validation_rejects_bad_manifests(env):
    base = copy.deepcopy(env.client.get("/api/v1/walk").json())
    del base["stops"][1]["tracks"]["ml-IN"]
    with pytest.raises(ApiError) as exc:
        walk.validate_manifest(base)
    assert exc.value.status == 422

    remote = copy.deepcopy(env.client.get("/api/v1/walk").json())
    remote["stops"][0]["tracks"]["en-IN"]["baseUrl"] = "https://example.com/a.mp3"
    with pytest.raises(ApiError):
        walk.validate_manifest(remote)

    demo_wrong = copy.deepcopy(env.client.get("/api/v1/walk").json())
    demo_wrong["stops"][1]["tracks"]["en-IN"]["demoUrl"] = "/guide/audio/gallery/en-IN.demo.mp3"
    with pytest.raises(ApiError):
        walk.validate_manifest(demo_wrong)

    wrong_order = copy.deepcopy(env.client.get("/api/v1/walk").json())
    wrong_order["stops"] = list(reversed(wrong_order["stops"]))
    with pytest.raises(ApiError):
        walk.validate_manifest(wrong_order)

    wrong_route = copy.deepcopy(env.client.get("/api/v1/walk").json())
    wrong_route["routeUrl"] = "/remote/walk.geojson"
    with pytest.raises(ApiError):
        walk.validate_manifest(wrong_route)


def test_public_metadata_cache_hit(env):
    op = role_client(env, "operator")
    before = env.app.state.cache.stats()["hits"]
    env.client.get("/api/v1/walk")
    env.client.get("/api/v1/walk")
    env.client.get("/api/v1/places")
    env.client.get("/api/v1/places")
    after = env.app.state.cache.stats()["hits"]
    assert after >= before + 2
    metrics = op.get("/api/v1/admin/metrics").json()
    assert metrics["cache"]["hits"] >= 2


def test_no_speech_endpoints(env):
    assert env.client.post("/api/v1/speech", json={}).status_code == 404
