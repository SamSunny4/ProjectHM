"""B1 exit: identical seed counts, fixture slot IDs and 16 slots."""

from __future__ import annotations

from conftest import slot_id

from app import clock


def test_reset_is_deterministic(env):
    r = env.client.get("/api/v1/places")
    assert r.status_code == 200
    body = r.json()
    counts = {p["id"]: p["occupancy"] for p in body["places"]}
    assert counts == {"napier": 74, "gallery": 18, "palace": 81}
    assert [p["id"] for p in body["places"]] == ["napier", "gallery", "palace"]
    levels = {p["id"]: p["level"] for p in body["places"]}
    assert levels == {"napier": "Moderate", "gallery": "Low", "palace": "High"}
    waits = {p["id"]: p["waitMin"] for p in body["places"]}
    assert waits == {"napier": 15, "gallery": 5, "palace": 25}
    assert body["demoNow"].endswith("Z")
    assert all(p["capacity"] == 100 for p in body["places"])


def test_seed_clock_and_slots(env):
    with env.store.read() as conn:
        now = clock.demo_now(conn)
    assert clock.utc_iso(now) == env.info["demoNow"]
    assert now.hour == 4 and now.minute == 35  # 10:05 IST

    slots = env.client.get(f"/api/v1/slots?date={env.day1}").json()["slots"]
    assert len(slots) == 8
    assert sorted({s["startsAt"][11:16] for s in slots}) == ["04:30", "06:00", "07:30", "09:00"]
    assert all(s["capacity"] == 12 for s in slots)
    assert slots[0]["id"] == f"napier-{env.day1}-0"
    assert slots[0]["level"] == "Moderate" and slots[0]["waitMin"] == 15
    assert "blockReason" not in slots[0]

    day2 = env.client.get(f"/api/v1/slots?date={env.day2}").json()["slots"]
    assert len(day2) == 8
    napier_pm = next(s for s in day2 if s["id"] == slot_id(env, env.day2, "napier", "2"))
    gallery_pm = next(s for s in day2 if s["id"] == slot_id(env, env.day2, "gallery", "3"))
    assert napier_pm["allocated"] == 12 and napier_pm["remaining"] == 0
    assert napier_pm["status"] == "full"
    assert gallery_pm["allocated"] == 11 and gallery_pm["remaining"] == 1


def test_pass_pairs(env):
    body = env.client.get(f"/api/v1/slots?date={env.day1}").json()
    assert len(body["passPairs"]) == 2
    assert body["passPairs"][0]["slotIds"] == [
        f"napier-{env.day1}-0",
        f"gallery-{env.day1}-1",
    ]
    assert body["passPairs"][0]["pricePaise"] == 13000
    assert body["suggestion"]["placeId"] == "gallery"

    # Day 2 afternoon pass is ineligible because Napier 13:00 is full.
    day2_pairs = env.client.get(f"/api/v1/slots?date={env.day2}").json()["passPairs"]
    assert len(day2_pairs) == 1


def test_unknown_date_rejected(env):
    assert env.client.get("/api/v1/slots?date=12-12-2026").status_code == 422


def test_demo_db_snapshot_exposes_only_non_pii_tables(env):
    res = env.client.get("/api/v1/demo/db")
    assert res.status_code == 200
    body = res.json()
    tables = {t["table"]: t["rows"] for t in body["sqlite"]["tables"]}
    assert tables["places"] == 3
    assert tables["synthetic_history"] >= 14400
    assert body["tinydb"]["walk"]["stops"][0]["id"] == "napier"
    assert body["forecastModel"]["algorithm"] == "RandomForestRegressor"
    serialized = str(body)
    for secret_key in ("password_hash", "token_hash", "visitor_id", "csrf"):
        assert secret_key not in serialized
