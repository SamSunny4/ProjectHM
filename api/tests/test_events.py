from datetime import datetime

from conftest import mutate, role_client

from app.config import IST
from app.services import conditions


def test_event_history(env):
    op = role_client(env, "operator")
    path = "/api/v1/admin/events"
    assert env.client.get(path).status_code in (401, 403)
    day = datetime.now(IST).date().isoformat()
    url = "/api/v1/crowd/forecast?placeId=gallery"
    before = op.get(url).json()
    assert before["date"] == day
    assert before["current"][0]["inputs"]["weather"] == "Offline assumption"
    body = dict(name="Art fair", place_id="gallery", day=day, start_min=600, end_min=690, boost=40)
    assert mutate(op, "POST", path, json=body).is_success
    after = op.get(url).json()
    assert after["forecasts"][0]["inputs"]["eventPct"] == 40
    assert after["forecasts"][0]["count"] > before["forecasts"][0]["count"]
    assert after["hourly"]["gallery"][10]["event"] == 40
    assert len(after["hourly"]["gallery"]) == 24
    assert after["forecasts"][1]["inputs"]["eventPct"] == 0
    event = path + "/" + str(op.get(path).json()[0]["id"])
    assert mutate(op, "PUT", event, json={**body, "end_min": 599}).status_code == 422
    assert mutate(op, "PUT", event, json={**body, "boost": 15}).is_success
    assert op.get(url).json()["forecasts"][0]["inputs"]["eventPct"] == 15
    assert mutate(op, "DELETE", event).is_success
    assert op.get(url).json()["forecasts"][0]["inputs"]["eventPct"] == 0
    rows = op.get("/api/v1/admin/history.csv").text.splitlines()
    assert len(rows) == 180 * 24 * 4 + 1
    assert rows[1].endswith("train") and rows[-1].endswith("validation")
    assert conditions.holiday("2026-08-26") == "Thiruvonam"


def test_hourly_weather(monkeypatch):
    monkeypatch.setenv("ROAMIQ_WEATHER", "on")
    monkeypatch.setattr(conditions, "_next", float("inf"))
    monkeypatch.setattr(conditions, "_hours", {"2026-12-13T10:00": (26, 7)})
    assert conditions.weather("2026-12-13", 10) == (26, 7, "Open-Meteo")
    assert conditions.weather("2026-12-13", 11)[2] == "Offline assumption"
