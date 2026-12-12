"""P1 Random Forest crowd forecasting trained on deterministic synthetic historical data."""

from __future__ import annotations

import math
import sqlite3
import threading
from datetime import date, datetime, timedelta
from random import Random

import numpy as np
from sklearn.ensemble import RandomForestRegressor

from .. import clock
from ..config import IST
from ..errors import ApiError
from .conditions import holiday, weather

PLACE_INDEX = {"napier": 0, "gallery": 1, "zoo": 2, "palace": 3}
PLACE_BASELINE = {"napier": 74, "gallery": 18, "zoo": 52, "palace": 81}
SLOTS_MIN = (600, 690, 780, 870)  # 10:00, 11:30, 13:00, 14:30 IST

_MODEL_LOCK = threading.Lock()
_CACHED_MODEL: dict | None = None

RATING_OCCUPANCY = {1: 15, 2: 30, 3: 55, 4: 78, 5: 95}
FEEDBACK_SAMPLE_WEIGHT = 35.0


def invalidate_model() -> None:
    global _CACHED_MODEL
    with _MODEL_LOCK:
        _CACHED_MODEL = None


FEATURES = [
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
]
DAYS = 180


def history(store):
    """Append missing completed IST days. Older data is retained for presentation."""
    today = datetime.now(IST).date()
    if getattr(store, "history_day", None) == today:
        return
    start = today - timedelta(days=DAYS)
    with store.write() as (conn, _):
        existing = {
            r[0] for r in conn.execute("SELECT DISTINCT day FROM synthetic_history WHERE day>=?", (start.isoformat(),))
        }
        for i in range(DAYS):
            dt = start + timedelta(days=i)
            day = dt.isoformat()
            if day in existing:
                continue
            # Deterministic synthetic history curve (non-cryptographic).
            rng = Random(day)  # nosec B311
            rows = []
            for hour in range(24):
                temp = round(28 + 4 * math.cos((hour - 14) * math.pi / 12) + rng.uniform(-2, 2), 1)
                rain = round(rng.uniform(1, 10), 1) if rng.random() < 0.2 else 0
                for pid, idx in PLACE_INDEX.items():
                    peak = [11, 13, 14, 17][idx]
                    profile = [77, 41, 68, 79][idx] * math.exp(-(((hour - peak) / 4.5) ** 2))
                    event = rng.choice([15, 25, 40]) if 8 <= hour <= 20 and rng.random() < 0.09 else 0
                    trend = rng.randint(-18, 18)
                    lift = 10 * (dt.weekday() >= 5) + 14 * bool(holiday(day)) + event
                    penalty = (rain * 2 + max(0, temp - 31) * 3) * (1 if idx >= 2 else 0.35)
                    target = profile + lift - penalty + trend * 0.45 + rng.uniform(-5, 5)
                    if hour < 7 or hour > 20:
                        target = rng.randint(0, 4)
                    rows.append(
                        (day, pid, hour, temp, rain, holiday(day), event, trend, max(0, min(100, round(target))))
                    )
            conn.executemany("INSERT INTO synthetic_history VALUES (?,?,?,?,?,?,?,?,?)", rows)
    store.history_day = today


def _features(pid, minute, dow, trend, recent, temp, rain, festival, event, mean):
    return [
        PLACE_INDEX[pid],
        minute // 60,
        dow,
        minute,
        trend,
        recent,
        int(dow >= 5),
        temp,
        rain,
        int(bool(festival)),
        event,
        mean,
    ]


def _ensure_model(conn) -> dict:
    global _CACHED_MODEL
    today = datetime.now(IST).date()
    with _MODEL_LOCK:
        feedback_rows = conn.execute(
            "SELECT place_id, visit_day, visit_hour, rating, reported_occupancy_pct, created_at "
            "FROM crowd_feedback ORDER BY id"
        ).fetchall()
        feedback_count = len(feedback_rows)
        last_feedback_id = (
            conn.execute("SELECT COALESCE(MAX(id), 0) FROM crowd_feedback").fetchone()[0]
            if feedback_count
            else 0
        )
        if (
            _CACHED_MODEL
            and _CACHED_MODEL["until"] == today.isoformat()
            and _CACHED_MODEL.get("feedbackSeq") == last_feedback_id
        ):
            return _CACHED_MODEL
        start = (today - timedelta(days=DAYS)).isoformat()
        split = (today - timedelta(days=30)).isoformat()
        means = {
            (p, h): round(avg, 2)
            for p, h, avg in conn.execute(
                "SELECT place_id,hour,avg(occupancy_pct) FROM synthetic_history "
                "WHERE day>=? AND day<? GROUP BY place_id,hour",
                (start, split),
            )
        }
        peaks = {pid: max(range(24), key=lambda h: means[pid, h]) for pid in PLACE_INDEX}
        x, y = [], []
        n = 0
        for d, p, h, t, r, f, e, trend, target in conn.execute(
            "SELECT * FROM synthetic_history WHERE day>=? AND day<? ORDER BY day,place_id,hour",
            (start, today.isoformat()),
        ):
            x.append(
                _features(
                    p,
                    h * 60,
                    date.fromisoformat(d).weekday(),
                    trend,
                    PLACE_BASELINE[p] + trend,
                    t,
                    r,
                    f,
                    e,
                    means[p, h],
                )
            )
            y.append(target)
            n += int(d < split)

        x_train = list(x[:n])
        y_train = list(y[:n])
        weights = [1.0] * len(x_train)

        for fb in feedback_rows:
            pid = fb["place_id"]
            if pid not in PLACE_INDEX:
                continue
            vday = fb["visit_day"]
            vhour = int(fb["visit_hour"])
            dow = date.fromisoformat(vday).weekday()
            temp, rain, _ = weather(vday, vhour)
            festival = holiday(vday)
            boost = min(
                40,
                conn.execute(
                    "SELECT COALESCE(SUM(boost),0) FROM venue_events WHERE place_id=? AND day=? "
                    "AND start_min<=? AND end_min>?",
                    (pid, vday, vhour * 60, vhour * 60),
                ).fetchone()[0],
            )
            mean = means.get((pid, vhour), float(PLACE_BASELINE[pid]))
            actual_pct = int(fb["reported_occupancy_pct"])
            # Include both baseline-aligned and live-aligned feature context so the forest
            # adjusts predictions for this venue/hour regardless of current sensor drift.
            for recent_val in (PLACE_BASELINE[pid], actual_pct):
                x_train.append(
                    _features(
                        pid,
                        vhour * 60,
                        dow,
                        recent_val - PLACE_BASELINE[pid],
                        recent_val,
                        temp,
                        rain,
                        festival,
                        boost,
                        mean,
                    )
                )
                y_train.append(actual_pct)
                weights.append(FEEDBACK_SAMPLE_WEIGHT)

        model = RandomForestRegressor(n_estimators=40, max_depth=12, random_state=42)
        model.fit(x_train, y_train, sample_weight=weights)
        mae = float(np.mean(np.abs(model.predict(x[n:]) - y[n:])))
        last_feedback_at = feedback_rows[-1]["created_at"] if feedback_rows else None
        _CACHED_MODEL = dict(
            model=model,
            means=means,
            algorithm="RandomForestRegressor",
            trees=40,
            features=FEATURES,
            trainingSamples=len(x_train),
            validationSamples=len(y) - n,
            feedbackSamples=feedback_count,
            lastFeedbackAt=last_feedback_at,
            feedbackSeq=last_feedback_id,
            mae=round(mae, 2),
            trainedOn=(
                "synthetic_historical_data+visitor_feedback" if feedback_count > 0 else "synthetic_historical_data"
            ),
            since=start,
            validationFrom=split,
            until=today.isoformat(),
            peakHours=peaks,
        )
        return _CACHED_MODEL


def model_metadata(conn):
    return {k: v for k, v in _ensure_model(conn).items() if k not in ("model", "means", "feedbackSeq")}


def _band(occ_pct: int, low_threshold: int = 40, high_threshold: int = 75) -> str:
    if occ_pct < low_threshold:
        return "Low"
    if occ_pct < high_threshold:
        return "Moderate"
    return "High"


def _place_thresholds(conn, place_id: str) -> tuple[int, int]:
    row = conn.execute(
        "SELECT low_threshold, high_threshold FROM attraction_sources WHERE place_id=?",
        (place_id,),
    ).fetchone()
    if row is None:
        return 40, 75
    return int(row["low_threshold"]), int(row["high_threshold"])


def calibrate_thresholds(conn, place_id: str) -> tuple[int, int]:
    """Shift a venue's Low/Moderate/High occupancy thresholds based on visitor crowdness ratings."""
    rows = conn.execute(
        "SELECT reported_occupancy_pct, COALESCE(sensor_occupancy_pct, reported_occupancy_pct) AS sensor_pct "
        "FROM crowd_feedback WHERE place_id=?",
        (place_id,),
    ).fetchall()
    if not rows:
        low_t, high_t = 40, 75
    else:
        avg_gap = sum(int(r["reported_occupancy_pct"]) - int(r["sensor_pct"]) for r in rows) / len(rows)
        shift = -round(avg_gap * 0.35)
        low_t = max(15, min(60, 40 + shift))
        high_t = max(low_t + 15, min(92, 75 + shift))
    conn.execute(
        "UPDATE attraction_sources SET low_threshold=?, high_threshold=?, updated_at=? WHERE place_id=?",
        (low_t, high_t, clock.wall_iso(), place_id),
    )
    return low_t, high_t


def _predicted_wait(occ_pct: int) -> int:
    if occ_pct < 30:
        return 5
    if occ_pct < 50:
        return 8
    if occ_pct < 70:
        return 14
    if occ_pct < 82:
        return 20
    return 26


def _live_crowd_context(conn, now: datetime) -> dict[str, tuple[int, int]]:
    """Return {place_id: (recent_occupancy_pct, baseline_pct)} from primary crowd records."""
    from . import crowd

    rows = conn.execute("SELECT place_id, baseline FROM attraction_sources").fetchall()
    ctx: dict[str, tuple[int, int]] = {}
    for row in rows:
        pid = row["place_id"]
        rec = crowd.resolve_primary_record(conn, pid, now)
        recent = rec["occupancyPercent"] if rec is not None else int(row["baseline"])
        ctx[pid] = (int(recent), int(row["baseline"]))
    return ctx


def _prediction_inputs(conn, info, place_id, day, start_min, recent_occupancy, baseline, events=None):
    dt = date.fromisoformat(day)
    dow = dt.weekday()
    base_val = int(baseline if baseline is not None else PLACE_BASELINE.get(place_id, 50))
    recent_val = int(recent_occupancy if recent_occupancy is not None else base_val)
    trend = recent_val - base_val

    hour = start_min // 60
    temp, rain, provider = weather(day, hour)
    festival = holiday(day)
    boost = (
        min(40, sum(b for start, end, b in events if start <= start_min < end))
        if events is not None
        else min(
            40,
            conn.execute(
                "SELECT COALESCE(SUM(boost),0) FROM venue_events WHERE place_id=? AND day=? "
                "AND start_min<=? AND end_min>?",
                (place_id, day, start_min, start_min),
            ).fetchone()[0],
        )
    )
    mean = info["means"][place_id, hour]
    features = _features(place_id, start_min, dow, trend, recent_val, temp, rain, festival, boost, mean)
    return features, dict(
        temperatureC=temp,
        rainMM=rain,
        weather=provider,
        holiday=festival,
        eventPct=boost,
        historicalHourMean=mean,
        peakHour=info["peakHours"][place_id],
        recentPct=recent_val,
    )


def _hourly(conn, day, live_ctx, place_id):
    info = _ensure_model(conn)
    series = {}
    for pid, (recent, base) in live_ctx.items():
        if pid not in PLACE_INDEX or (place_id and pid != place_id):
            continue
        events = conn.execute(
            "SELECT start_min,end_min,boost FROM venue_events WHERE day=? AND place_id=?", (day, pid)
        ).fetchall()
        features, inputs = zip(
            *[_prediction_inputs(conn, info, pid, day, h * 60, recent, base, events) for h in range(24)], strict=True
        )
        estimates = info["model"].predict(features)
        series[pid] = [
            dict(
                percent=round(value),
                typical=round(row["historicalHourMean"]),
                event=row["eventPct"],
                temp=row["temperatureC"],
                rain=row["rainMM"],
                weather=row["weather"],
            )
            for value, row in zip(estimates, inputs, strict=True)
        ]
    return series


def predict_slot(
    conn,
    place_id: str,
    day: str,
    start_min: int,
    slot_id: str | None = None,
    starts_at: str | None = None,
    recent_occupancy: int | None = None,
    baseline: int | None = None,
) -> dict:
    """Predict future slot occupancy and wait time using the trained Random Forest."""
    info = _ensure_model(conn)
    model: RandomForestRegressor = info["model"]
    features, inputs = _prediction_inputs(conn, info, place_id, day, start_min, recent_occupancy, baseline)
    x = np.asarray([features], dtype=np.float64)
    tree_preds = np.asarray([tree.predict(x)[0] for tree in model.estimators_], dtype=np.float64)
    mean_pred = float(np.mean(tree_preds))
    std_pred = float(np.std(tree_preds))

    src_row = conn.execute(
        "SELECT capacity, low_threshold, high_threshold FROM attraction_sources WHERE place_id=?",
        (place_id,),
    ).fetchone()
    capacity = int(src_row["capacity"])
    low_t = int(src_row["low_threshold"])
    high_t = int(src_row["high_threshold"])
    count = max(0, min(capacity, round(mean_pred * capacity / 100)))
    occ_pct = min(100, max(0, round((count / capacity) * 100)))
    confidence = round(max(0.55, min(0.95, 0.96 - (std_pred / 30.0))), 2)

    record = {
        "placeId": place_id,
        "count": count,
        "capacity": capacity,
        "occupancyPercent": occ_pct,
        "predictedWaitMin": _predicted_wait(occ_pct),
        "level": _band(occ_pct, low_t, high_t),
        "thresholds": {"lowMaxPct": low_t, "moderateMaxPct": high_t},
        "source": "prediction",
        "confidence": confidence,
        "estimated": True,
        "timestamp": clock.wall_iso(),
        "inputs": inputs,
    }
    if slot_id is not None:
        record["slotId"] = slot_id
    if starts_at is not None:
        record["startsAt"] = starts_at
    return record


def forecast_for_day(conn, day: str, place_id: str | None = None) -> dict:
    """Return Random Forest predictions for all future/configured slots on a date."""
    now = datetime.now(IST)
    live_ctx = _live_crowd_context(conn, now)

    if place_id:
        rows = conn.execute(
            "SELECT id, place_id, starts_at, ends_at, start_min, blocked, capacity FROM slots "
            "WHERE day=? AND place_id=? ORDER BY start_min",
            (day, place_id),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT id, place_id, starts_at, ends_at, start_min, blocked, capacity FROM slots WHERE day=? "
            "ORDER BY CASE place_id WHEN 'napier' THEN 0 WHEN 'gallery' THEN 1 ELSE 2 END, start_min",
            (day,),
        ).fetchall()

    current = [
        predict_slot(
            conn,
            pid,
            now.date().isoformat(),
            now.hour * 60 + now.minute,
            starts_at=clock.utc_iso(now),
            recent_occupancy=recent,
            baseline=base,
        )
        for pid, (recent, base) in live_ctx.items()
        if pid in PLACE_INDEX and (not place_id or place_id == pid)
    ]
    forecasts = []
    for r in rows:
        recent, base = live_ctx.get(r["place_id"], (PLACE_BASELINE.get(r["place_id"], 50), 50))
        pred = predict_slot(
            conn,
            r["place_id"],
            day,
            int(r["start_min"]),
            slot_id=r["id"],
            starts_at=r["starts_at"],
            recent_occupancy=recent,
            baseline=base,
        )
        pred["endsAt"] = r["ends_at"]
        forecasts.append(pred)

    for pid in ("napier", "gallery"):
        if (not place_id or place_id == pid) and not any(row["place_id"] == pid for row in rows):
            for minute in SLOTS_MIN:
                local = datetime.fromisoformat(day).replace(tzinfo=IST) + timedelta(minutes=minute)
                recent, base = live_ctx[pid]
                forecasts.append(
                    predict_slot(
                        conn, pid, day, minute, starts_at=clock.utc_iso(local), recent_occupancy=recent, baseline=base
                    )
                )
    # Also include non-bookable open spaces / gardens if filtering for all places.
    if place_id is None or place_id in ("zoo", "palace"):
        extras = [place_id] if place_id in ("zoo", "palace") else ["zoo", "palace"]
        for extra_id in extras:
            recent, base = live_ctx.get(extra_id, (PLACE_BASELINE.get(extra_id, 50), 50))
            for start_min in SLOTS_MIN:
                start_local = datetime.combine(
                    datetime.strptime(day, "%Y-%m-%d").date(),
                    datetime.min.time().replace(hour=start_min // 60, minute=start_min % 60),
                    tzinfo=IST,
                )
                pred = predict_slot(
                    conn,
                    extra_id,
                    day,
                    start_min,
                    starts_at=clock.utc_iso(start_local),
                    recent_occupancy=recent,
                    baseline=base,
                )
                pred["endsAt"] = clock.utc_iso(start_local + timedelta(minutes=30))
                forecasts.append(pred)

    return {
        "asOf": clock.wall_iso(),
        "demoNow": clock.utc_iso(now),
        "date": day,
        "model": model_metadata(conn),
        "forecasts": forecasts,
        "current": current,
        "hourly": _hourly(conn, day, live_ctx, place_id),
    }


def agent_recommendation(slot_rows: list[dict]) -> dict | None:
    """Smart Booking Agent: rank open slots using ML predictions alongside rule constraints."""
    open_rows = [r for r in slot_rows if r["status"] == "open" and r["remaining"] > 0]
    if not open_rows:
        return None
    best = min(
        open_rows,
        key=lambda r: (
            r.get("forecastOccupancyPercent", r["waitMin"]),
            r.get("forecastWaitMin", r["waitMin"]),
            r["startsAt"],
        ),
    )
    return {
        "slotId": best["id"],
        "placeId": best["placeId"],
        "startsAt": best["startsAt"],
        "predictedOccupancyPercent": best.get("forecastOccupancyPercent", 0),
        "predictedWaitMin": best.get("forecastWaitMin", best["waitMin"]),
        "confidence": best.get("forecastConfidence", 0.8),
        "source": "prediction",
        "estimated": True,
        "reason": (
            f"Random Forest predicts {best.get('forecastOccupancyPercent', 0)}% occupancy "
            f"(~{best.get('forecastWaitMin', best['waitMin'])}m wait)"
        ),
    }


def agent_pass_recommendation(slot_rows: list[dict], pass_pairs: list[dict]) -> dict | None:
    """Smart Booking Agent for ₹130 passes: compare combined ML-predicted occupancy and wait."""
    by_id = {r["id"]: r for r in slot_rows if r["status"] == "open" and r["remaining"] > 0}
    candidates = []
    for pair in pass_pairs:
        if not pair.get("eligible", True):
            continue
        legs = [by_id.get(sid) for sid in pair["slotIds"]]
        if len(legs) != 2 or any(leg is None for leg in legs):
            continue
        leg_a, leg_b = legs[0], legs[1]
        if leg_a is None or leg_b is None:
            continue
        occ_sum = leg_a.get("forecastOccupancyPercent", 0) + leg_b.get("forecastOccupancyPercent", 0)
        wait_sum = leg_a.get("forecastWaitMin", leg_a["waitMin"]) + leg_b.get("forecastWaitMin", leg_b["waitMin"])
        conf_avg = round((leg_a.get("forecastConfidence", 0.8) + leg_b.get("forecastConfidence", 0.8)) / 2, 2)
        candidates.append((occ_sum, wait_sum, leg_a["startsAt"], pair, conf_avg))
    if not candidates:
        return None
    occ_sum, wait_sum, _starts, best_pair, conf_avg = min(candidates, key=lambda c: (c[0], c[1], c[2]))
    return {
        "id": best_pair["id"],
        "slotIds": best_pair["slotIds"],
        "totalPaise": best_pair["pricePaise"],
        "predictedOccupancyAvg": round(occ_sum / 2),
        "predictedWaitMin": wait_sum,
        "confidence": conf_avg,
        "source": "prediction",
        "estimated": True,
        "reason": (
            f"Random Forest predicts {round(occ_sum / 2)}% avg occupancy across both pass stops "
            f"(~{wait_sum}m combined wait)"
        ),
    }


def submit_crowd_feedback(store, cache, session: dict, body) -> dict:
    """Record a post-sightseeing crowdness rating, calibrate venue thresholds, and retrain the ML model."""
    from . import crowd

    history(store)
    place_id = body.placeId
    if place_id not in PLACE_INDEX:
        raise ApiError(422, "unknown_place", f"unknown placeId {place_id}")

    visitor_id = session["visitor_id"]
    ticket_id = body.ticketId
    reported_pct = RATING_OCCUPANCY[int(body.rating)]
    comment = (body.comment or "").strip() or None
    created_at = clock.wall_iso()

    try:
        with store.write() as (conn, events):
            demo_now = clock.demo_now(conn)
            now_ist = demo_now.astimezone(IST)
            visit_day = body.visitDay or now_ist.date().isoformat()
            visit_hour = body.visitHour if body.visitHour is not None else now_ist.hour

            if body.visitDay:
                try:
                    visit_day = date.fromisoformat(body.visitDay).isoformat()
                except ValueError:
                    raise ApiError(422, "invalid_date", "visitDay must be YYYY-MM-DD") from None

            if ticket_id:
                row = conn.execute(
                    "SELECT t.id, t.place_id, t.status, b.visitor_id, s.day, s.start_min "
                    "FROM tickets t "
                    "JOIN bookings b ON b.ref = t.booking_ref "
                    "JOIN slots s ON s.id = t.slot_id "
                    "WHERE t.id = ?",
                    (ticket_id,),
                ).fetchone()
                if row is None or row["visitor_id"] != visitor_id:
                    raise ApiError(404, "not_found", "ticket not found")
                if row["status"] not in ("entered", "exited"):
                    raise ApiError(
                        409,
                        "visit_not_completed",
                        "Crowdness can be rated after entering or exiting the venue.",
                    )
                place_id = row["place_id"]
                if place_id not in PLACE_INDEX:
                    raise ApiError(422, "unknown_place", f"unknown placeId {place_id}")
                visit_day = row["day"]
                visit_hour = int(row["start_min"]) // 60

            primary = crowd.resolve_primary_record(conn, place_id, demo_now)
            sensor_pct = int(primary["occupancyPercent"]) if primary is not None else PLACE_BASELINE[place_id]

            user = conn.execute("SELECT username FROM users WHERE id=?", (visitor_id,)).fetchone()
            username = user["username"] if user is not None else None

            cur = conn.execute(
                "INSERT INTO crowd_feedback("
                "visitor_id, username, ticket_id, place_id, visit_day, visit_hour, "
                "rating, reported_occupancy_pct, sensor_occupancy_pct, comment, created_at"
                ") VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (
                    visitor_id,
                    username,
                    ticket_id,
                    place_id,
                    visit_day,
                    visit_hour,
                    int(body.rating),
                    reported_pct,
                    sensor_pct,
                    comment,
                    created_at,
                ),
            )
            feedback_id = cur.lastrowid
            low_t, high_t = calibrate_thresholds(conn, place_id)
            events.append({"type": "refresh", "placeId": place_id, "at": created_at})
    except sqlite3.IntegrityError:
        raise ApiError(409, "already_rated", "Crowdness has already been rated for this visit.") from None

    invalidate_model()
    cache.invalidate("places")
    cache.invalidate("crowd")
    cache.invalidate("forecast:")
    cache.invalidate("slots:")

    with store.read() as conn:
        now = datetime.now(IST)
        live_ctx = _live_crowd_context(conn, now)
        recent, base = live_ctx.get(place_id, (PLACE_BASELINE[place_id], PLACE_BASELINE[place_id]))
        updated_pred = predict_slot(
            conn,
            place_id,
            now.date().isoformat(),
            now.hour * 60 + now.minute,
            starts_at=clock.utc_iso(now),
            recent_occupancy=recent,
            baseline=base,
        )
        model = model_metadata(conn)

    return {
        "ok": True,
        "feedback": {
            "id": feedback_id,
            "placeId": place_id,
            "ticketId": ticket_id,
            "visitDay": visit_day,
            "visitHour": visit_hour,
            "rating": int(body.rating),
            "reportedOccupancyPercent": reported_pct,
            "sensorOccupancyPercent": sensor_pct,
            "comment": comment,
            "createdAt": created_at,
        },
        "thresholds": {"lowMaxPct": low_t, "moderateMaxPct": high_t},
        "model": model,
        "forecast": updated_pred,
    }


def crowd_feedback_status(store, visitor_id: str | None = None) -> dict:
    """Return pending exited visits for the current user, their ratings, and per-place aggregates."""
    with store.read() as conn:
        summary_rows = conn.execute(
            "SELECT place_id, COUNT(*) AS cnt, AVG(rating) AS avg_rating, "
            "AVG(reported_occupancy_pct) AS avg_pct "
            "FROM crowd_feedback GROUP BY place_id"
        ).fetchall()
        summary = {}
        for r in summary_rows:
            latest = conn.execute(
                "SELECT rating, reported_occupancy_pct, created_at FROM crowd_feedback "
                "WHERE place_id=? ORDER BY id DESC LIMIT 1",
                (r["place_id"],),
            ).fetchone()
            low_t, high_t = _place_thresholds(conn, r["place_id"])
            summary[r["place_id"]] = {
                "placeId": r["place_id"],
                "count": int(r["cnt"]),
                "avgRating": round(float(r["avg_rating"]), 2),
                "avgOccupancyPercent": round(float(r["avg_pct"])),
                "latestRating": int(latest["rating"]) if latest else None,
                "latestOccupancyPercent": int(latest["reported_occupancy_pct"]) if latest else None,
                "latestAt": latest["created_at"] if latest else None,
                "thresholds": {"lowMaxPct": low_t, "moderateMaxPct": high_t},
            }

        recent_rows = conn.execute(
            "SELECT f.id, f.place_id, f.rating, f.reported_occupancy_pct, f.comment, "
            "f.visit_day, f.visit_hour, f.created_at, COALESCE(u.display_name, f.username, 'Visitor') AS author "
            "FROM crowd_feedback f LEFT JOIN users u ON u.id = f.visitor_id "
            "ORDER BY f.id DESC LIMIT 8"
        ).fetchall()
        recent = [
            {
                "id": r["id"],
                "placeId": r["place_id"],
                "rating": int(r["rating"]),
                "reportedOccupancyPercent": int(r["reported_occupancy_pct"]),
                "comment": r["comment"],
                "visitDay": r["visit_day"],
                "visitHour": int(r["visit_hour"]),
                "author": r["author"],
                "createdAt": r["created_at"],
            }
            for r in recent_rows
        ]

        pending_tickets = []
        my_feedback = []
        if visitor_id:
            pending_rows = conn.execute(
                "SELECT t.id AS ticket_id, t.booking_ref, t.place_id, t.status, t.exited_at, "
                "s.starts_at, s.ends_at "
                "FROM tickets t "
                "JOIN bookings b ON b.ref = t.booking_ref "
                "JOIN slots s ON s.id = t.slot_id "
                "LEFT JOIN crowd_feedback f ON f.ticket_id = t.id "
                "WHERE b.visitor_id = ? AND t.status = 'exited' AND f.id IS NULL "
                "ORDER BY t.exited_at DESC, t.rowid DESC",
                (visitor_id,),
            ).fetchall()
            pending_tickets = [
                {
                    "ticketId": r["ticket_id"],
                    "bookingRef": r["booking_ref"],
                    "placeId": r["place_id"],
                    "status": r["status"],
                    "startsAt": r["starts_at"],
                    "endsAt": r["ends_at"],
                    "exitedAt": r["exited_at"],
                }
                for r in pending_rows
            ]
            my_rows = conn.execute(
                "SELECT id, ticket_id, place_id, visit_day, visit_hour, rating, "
                "reported_occupancy_pct, comment, created_at "
                "FROM crowd_feedback WHERE visitor_id=? ORDER BY id DESC LIMIT 20",
                (visitor_id,),
            ).fetchall()
            my_feedback = [
                {
                    "id": r["id"],
                    "ticketId": r["ticket_id"],
                    "placeId": r["place_id"],
                    "visitDay": r["visit_day"],
                    "visitHour": int(r["visit_hour"]),
                    "rating": int(r["rating"]),
                    "reportedOccupancyPercent": int(r["reported_occupancy_pct"]),
                    "comment": r["comment"],
                    "createdAt": r["created_at"],
                }
                for r in my_rows
            ]

    return {
        "totalRatings": sum(item["count"] for item in summary.values()),
        "summary": summary,
        "recent": recent,
        "pendingTickets": pending_tickets,
        "myFeedback": my_feedback,
    }
