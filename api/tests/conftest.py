"""Per-test isolated SQLite + TinyDB state."""

from __future__ import annotations

import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.config import Settings  # noqa: E402
from app.db import Store  # noqa: E402
from app.main import create_app  # noqa: E402
from app.seed import reset  # noqa: E402


@pytest.fixture()
def env(tmp_path, monkeypatch):
    monkeypatch.setenv("ROAMIQ_WEATHER", "off")
    monkeypatch.setenv("ROAMIQ_STATE_DIR", str(tmp_path))
    monkeypatch.setenv("ROAMIQ_DB_PATH", str(tmp_path / "db.sqlite3"))
    monkeypatch.setenv("ROAMIQ_GUIDE_DB", str(tmp_path / "guide.json"))
    monkeypatch.delenv("ROAMIQ_NATS_URL", raising=False)
    settings = Settings()
    store = Store(settings.db_path)
    info = reset(settings, store)
    app = create_app(settings)
    base = TestClient(app)
    yield SimpleNamespace(
        app=app,
        client=base,
        settings=settings,
        store=store,
        info=info,
        day1=info["day1"],
        day2=info["day2"],
    )


def role_client(env, role: str = "visitor", username: str = "admin", password: str = "admin"):
    client = TestClient(env.app)
    body = {"role": role}
    if role == "operator":
        body.update({"username": username, "password": password})
    response = client.post("/api/v1/session", json=body)
    assert response.status_code == 200, response.text
    client.csrf = response.json()["csrfToken"]  # type: ignore[attr-defined]
    return client


def mutate(client, method: str, url: str, **kwargs):
    headers = dict(kwargs.pop("headers", {}))
    headers["X-CSRF-Token"] = client.csrf  # type: ignore[attr-defined]
    return client.request(method, url, headers=headers, **kwargs)


def slot_id(env, day: str, place: str, index: str) -> str:
    return f"{place}-{day}-{index}"
