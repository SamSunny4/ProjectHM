"""Place and slot read models, availability and rule-based suggestions."""

from __future__ import annotations

from datetime import date, datetime, timedelta

from .. import clock
from ..config import IST
from . import crowd, forecast, policy


def allocated(conn, slot_id: str) -> int:
    row = conn.execute(
        "SELECT COUNT(*) AS n FROM tickets WHERE slot_id=? AND status!='cancelled'", (slot_id,)
    ).fetchone()
    return int(row["n"])


def occupancy(conn, place_id: str) -> int:
    place = conn.execute("SELECT baseline FROM places WHERE id=?", (place_id,)).fetchone()
    if place is None:
        return 0
    row = conn.execute(
        "SELECT COALESCE(SUM(CASE direction WHEN 'entry' THEN 1 WHEN 'exit' THEN -1 ELSE 0 END),0) AS n "
        "FROM scan_ledger WHERE place_id=? AND result='accepted'",
        (place_id,),
    ).fetchone()
    return int(place["baseline"]) + int(row["n"])


def level(value: int, capacity: int, low_threshold: int = 40, high_threshold: int = 75) -> str:
    """Occupancy band, displayed with initial capitals in the shared contract."""
    if capacity <= 0:
        return "Low"
    pct = (value / capacity) * 100.0
    if pct < low_threshold:
        return "Low"
    if pct < high_threshold:
        return "Moderate"
    return "High"


def wait_level(wait_min: int) -> str:
    """Synthetic per-slot crowd band: 5 Low, 10/15 Moderate, 25 High."""
    if wait_min < 10:
        return "Low"
    if wait_min <= 20:
        return "Moderate"
    return "High"


def day_blocked(conn, place_id: str, day: str) -> bool:
    row = conn.execute("SELECT blocked FROM date_blocks WHERE place_id=? AND day=?", (place_id, day)).fetchone()
    return bool(row and row["blocked"])


def slot_status(conn, slot, now: datetime, rules=None) -> str:
    if day_blocked(conn, slot["place_id"], slot["day"]) or slot["blocked"]:
        return "blocked"
    if allocated(conn, slot["id"]) >= slot["capacity"]:
        return "full"
    if now > datetime.fromisoformat(slot["ends_at"].replace("Z", "+00:00")):
        return "expired"
    return policy.restriction(rules or policy.rules(conn), slot, now) or "open"


def _place_row(conn, place, now: datetime, policy_rules: dict | None = None) -> dict:
    primary = crowd.resolve_primary_record(conn, place["id"], now)
    occ = primary["count"] if primary is not None else occupancy(conn, place["id"])
    thresholds = primary.get("thresholds") if primary is not None else None
    low_t = int(thresholds["lowMaxPct"]) if thresholds else 40
    high_t = int(thresholds["moderateMaxPct"]) if thresholds else 75
    open_time, close_time = policy.location_hours(policy_rules or policy.rules(conn), place["id"])
    row = {
        "id": place["id"],
        "name": place["name"],
        "lng": place["lng"],
        "lat": place["lat"],
        "occupancy": occ,
        "capacity": place["capacity"],
        "level": level(occ, place["capacity"], low_t, high_t),
        "waitMin": place["wait_min"],
        "bookable": bool(place["bookable"]),
        "openingTime": open_time,
        "closingTime": close_time,
        "thresholds": {"lowMaxPct": low_t, "moderateMaxPct": high_t},
    }
    if primary is not None:
        row.update(
            {
                "occupancyPercent": primary["occupancyPercent"],
                "source": primary["source"],
                "confidence": primary["confidence"],
                "estimated": primary["estimated"],
                "dataClass": primary["dataClass"],
                "timestamp": primary["timestamp"],
            }
        )
    return row


def places_snapshot(store, cache, now: datetime) -> dict:
    def produce() -> dict:
        with store.read() as conn:
            places = conn.execute("SELECT * FROM places ORDER BY rowid").fetchall()
            rules_obj = policy.rules(conn)
            return {
                "asOf": clock.wall_iso(),
                "demoNow": clock.utc_iso(now),
                "clockMode": "simulated" if clock.is_simulated() else "live",
                "bookingRules": rules_obj,
                "places": [_place_row(conn, p, now, rules_obj) for p in places],
            }

    cached = cache.get("places", produce)
    return {
        **cached,
        "demoNow": clock.utc_iso(now),
        "clockMode": "simulated" if clock.is_simulated() else "live",
    }


def pass_pairs(conn, day: str, eligible_only: bool = False) -> list[dict]:
    pairs = []
    rules = policy.rules(conn)
    now = clock.demo_now(conn)
    for label, am, pm in (("am", "0", "1"), ("pm", "2", "3")):
        first = f"napier-{day}-{am}"
        second = f"gallery-{day}-{pm}"
        rows = conn.execute(
            "SELECT id,place_id,capacity,blocked,day,starts_at,ends_at,wait_min FROM slots WHERE id IN (?,?)",
            (first, second),
        ).fetchall()
        if len(rows) != 2:
            continue
        eligible = rules["passEnabled"] and all(slot_status(conn, r, now, rules) == "open" for r in rows)
        if eligible_only and not eligible:
            continue
        by_id = {r["id"]: r for r in rows}
        wait_sum = int(by_id[first]["wait_min"]) + int(by_id[second]["wait_min"])
        pairs.append(
            {
                "id": f"pass-{day}-{label}",
                "day": day,
                "label": label,
                "slotIds": [first, second],
                "startsAt": by_id[first]["starts_at"],
                "waitMin": wait_sum,
                "pricePaise": 13000,
                "totalPaise": 13000,
                "eligible": eligible,
            }
        )
    return pairs


def find_pair(conn, slot_ids: list[str]) -> dict | None:
    day = slot_ids[0].split("-")[1] if "-" in slot_ids[0] else ""
    if not day or any(s.split("-")[1] != day if "-" in s else True for s in slot_ids):
        return None
    for pair in pass_pairs(conn, day):
        if set(pair["slotIds"]) == set(slot_ids):
            return pair
    return None


def _slot_row(conn, slot, now: datetime, live_ctx: dict[str, tuple[int, int]] | None = None) -> dict:
    alloc = allocated(conn, slot["id"])
    place = conn.execute("SELECT price_paise,capacity,baseline FROM places WHERE id=?", (slot["place_id"],)).fetchone()
    if live_ctx and slot["place_id"] in live_ctx:
        recent, base = live_ctx[slot["place_id"]]
    else:
        recent, base = int(place["baseline"]), int(place["baseline"])
    pred = forecast.predict_slot(
        conn,
        slot["place_id"],
        slot["day"],
        int(slot["start_min"]),
        slot_id=slot["id"],
        starts_at=slot["starts_at"],
        recent_occupancy=recent,
        baseline=base,
    )
    return {
        "id": slot["id"],
        "placeId": slot["place_id"],
        "day": slot["day"],
        "startsAt": slot["starts_at"],
        "endsAt": slot["ends_at"],
        "capacity": slot["capacity"],
        "allocated": alloc,
        "remaining": max(0, slot["capacity"] - alloc),
        "slotBlocked": bool(slot["blocked"]),
        "dayBlocked": day_blocked(conn, slot["place_id"], slot["day"]),
        "status": slot_status(conn, slot, now),
        "waitMin": slot["wait_min"],
        "level": wait_level(slot["wait_min"]),
        "pricePaise": place["price_paise"],
        "forecastCount": pred["count"],
        "forecastOccupancyPercent": pred["occupancyPercent"],
        "forecastWaitMin": pred["predictedWaitMin"],
        "forecastLevel": pred["level"],
        "forecastConfidence": pred["confidence"],
        "forecastSource": "prediction",
    }


def suggest_single(rows: list[dict]) -> dict | None:
    # Open, unexpired slots with space; lowest wait then earliest start.
    candidates = [r for r in rows if r["status"] == "open" and r["remaining"] > 0]
    if not candidates:
        return None
    best = min(candidates, key=lambda r: (r["waitMin"], r["startsAt"]))
    return {"slotId": best["id"], "placeId": best["placeId"], "waitMin": best["waitMin"]}


def suggest_pass(pairs: list[dict]) -> dict | None:
    # Eligible pass pairs; lowest combined wait then earliest start.
    candidates = [p for p in pairs if p.get("eligible", True)]
    if not candidates:
        return None
    best = min(candidates, key=lambda p: (p["waitMin"], p["startsAt"]))
    return {
        "id": best["id"],
        "slotIds": best["slotIds"],
        "waitMin": best["waitMin"],
        "totalPaise": best["pricePaise"],
    }


def slots_snapshot(store, cache, day: str, now: datetime) -> dict:
    forecast.history(store)

    def produce() -> dict:
        from ..seed import ensure_inventory

        with store.read() as conn:
            rules_obj = policy.rules(conn)
            today = now.astimezone(IST).date()
            visit = date.fromisoformat(day)
            rows = conn.execute(
                "SELECT * FROM slots WHERE day=? ORDER BY "
                "CASE place_id WHEN 'napier' THEN 0 WHEN 'gallery' THEN 1 ELSE 2 END, start_min",
                (day,),
            ).fetchall()
        if not rows and today <= visit <= today + timedelta(days=rules_obj["maxDaysAhead"]):
            with store.write() as (wconn, _events):
                ensure_inventory(wconn, day, rules_obj.get("locationHours"))
        with store.read() as conn:
            rows = conn.execute(
                "SELECT * FROM slots WHERE day=? ORDER BY "
                "CASE place_id WHEN 'napier' THEN 0 WHEN 'gallery' THEN 1 ELSE 2 END, start_min",
                (day,),
            ).fetchall()
            live_ctx = forecast._live_crowd_context(conn, now)
            items = [_slot_row(conn, r, now, live_ctx) for r in rows]
            eligible_pairs = pass_pairs(conn, day, eligible_only=True)
            return {
                "date": day,
                "bookingRules": policy.rules(conn),
                "demoNow": clock.utc_iso(now),
                "slots": items,
                "passPairs": eligible_pairs,
                "suggestion": suggest_single(items),
                "passSuggestion": suggest_pass(eligible_pairs),
                "agentRecommendation": forecast.agent_recommendation(items),
                "agentPassRecommendation": forecast.agent_pass_recommendation(items, eligible_pairs),
            }

    minute_key = now.astimezone(IST).strftime("%Y-%m-%dT%H:%M")
    cached = cache.get(f"slots:{day}:{minute_key}", produce)
    return {**cached, "demoNow": clock.utc_iso(now)}
