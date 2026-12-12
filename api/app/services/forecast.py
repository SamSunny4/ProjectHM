"""P1 Random Forest crowd forecasting trained on deterministic synthetic historical data."""

from __future__ import annotations

import math
import threading
from datetime import datetime, timedelta

import numpy as np
from sklearn.ensemble import RandomForestRegressor

from .. import clock
from ..config import IST

PLACE_INDEX = {"napier": 0, "gallery": 1, "zoo": 2, "palace": 3}
PLACE_CAPACITY = {"napier": 100, "gallery": 100, "zoo": 100, "palace": 100}
SLOTS_MIN = (600, 690, 780, 870)  # 10:00, 11:30, 13:00, 14:30 IST

_MODEL_LOCK = threading.Lock()
_CACHED_MODEL: dict | None = None


def _synthetic_occupancy(place_id: str, start_min: int, day_of_week: int, day_idx: int) -> int:
    """Realistic Trivandrum attraction occupancy curve for synthetic training."""
    is_weekend = 1 if day_of_week >= 5 else 0
    if place_id == "napier":
        base = {600: 71, 690: 84, 780: 54, 870: 66}[start_min] + (9 if is_weekend else 0)
    elif place_id == "gallery":
        base = {600: 19, 690: 34, 780: 46, 870: 25}[start_min] + (7 if is_weekend else 0)
    elif place_id == "zoo":
        base = {600: 50, 690: 68, 780: 58, 870: 72}[start_min] + (12 if is_weekend else 0)
    else:  # palace open grounds peak later in the day
        base = {600: 42, 690: 54, 780: 72, 870: 86}[start_min] + (10 if is_weekend else 0)
    # Deterministic smooth wave simulating seasonal/day variation without randomness flakiness.
    wave = round(4 * math.sin((day_idx + 1) * 0.7 + PLACE_INDEX[place_id]))
    return max(5, min(98, base + wave))


def _features(place_id: str, start_min: int, day_of_week: int) -> list[float]:
    return [
        float(PLACE_INDEX[place_id]),
        float(start_min),
        float(day_of_week),
        1.0 if day_of_week >= 5 else 0.0,
    ]


def _ensure_model() -> dict:
    global _CACHED_MODEL
    if _CACHED_MODEL is not None:
        return _CACHED_MODEL
    with _MODEL_LOCK:
        if _CACHED_MODEL is not None:
            return _CACHED_MODEL
        X_train, y_train = [], []
        X_val, y_val = [], []
        anchor = datetime(2026, 11, 14, tzinfo=IST)
        for day_idx in range(28):
            dow = (anchor + timedelta(days=day_idx)).weekday()
            for place_id in PLACE_INDEX:
                for start_min in SLOTS_MIN:
                    feat = _features(place_id, start_min, dow)
                    target = _synthetic_occupancy(place_id, start_min, dow, day_idx)
                    if day_idx < 21:
                        X_train.append(feat)
                        y_train.append(target)
                    else:
                        X_val.append(feat)
                        y_val.append(target)

        X_tr = np.asarray(X_train, dtype=np.float64)
        y_tr = np.asarray(y_train, dtype=np.float64)
        X_va = np.asarray(X_val, dtype=np.float64)
        y_va = np.asarray(y_val, dtype=np.float64)

        model = RandomForestRegressor(n_estimators=40, max_depth=8, random_state=42)
        model.fit(X_tr, y_tr)
        preds = model.predict(X_va)
        mae = float(np.mean(np.abs(preds - y_va)))
        _CACHED_MODEL = {
            "model": model,
            "algorithm": "RandomForestRegressor",
            "trees": 40,
            "trainingSamples": len(X_train),
            "validationSamples": len(X_val),
            "mae": round(mae, 2),
        }
        return _CACHED_MODEL


def model_metadata() -> dict:
    info = _ensure_model()
    return {
        "algorithm": info["algorithm"],
        "trees": info["trees"],
        "trainingSamples": info["trainingSamples"],
        "validationSamples": info["validationSamples"],
        "mae": info["mae"],
        "trainedOn": "synthetic_historical_data",
    }


def _band(occ_pct: int) -> str:
    if occ_pct < 40:
        return "Low"
    if occ_pct < 75:
        return "Moderate"
    return "High"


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


def predict_slot(
    place_id: str,
    day: str,
    start_min: int,
    slot_id: str | None = None,
    starts_at: str | None = None,
) -> dict:
    """Predict future slot occupancy and wait time using the trained Random Forest."""
    info = _ensure_model()
    model: RandomForestRegressor = info["model"]
    dt = datetime.strptime(day, "%Y-%m-%d").date()
    dow = dt.weekday()
    x = np.asarray([_features(place_id, start_min, dow)], dtype=np.float64)
    tree_preds = np.asarray([tree.predict(x)[0] for tree in model.estimators_], dtype=np.float64)
    mean_pred = float(np.mean(tree_preds))
    std_pred = float(np.std(tree_preds))

    capacity = PLACE_CAPACITY.get(place_id, 100)
    count = max(0, min(capacity, round(mean_pred)))
    occ_pct = min(100, max(0, round((count / capacity) * 100)))
    confidence = round(max(0.55, min(0.95, 0.96 - (std_pred / 30.0))), 2)

    record = {
        "placeId": place_id,
        "count": count,
        "capacity": capacity,
        "occupancyPercent": occ_pct,
        "predictedWaitMin": _predicted_wait(occ_pct),
        "level": _band(occ_pct),
        "source": "prediction",
        "confidence": confidence,
        "estimated": True,
        "timestamp": clock.wall_iso(),
    }
    if slot_id is not None:
        record["slotId"] = slot_id
    if starts_at is not None:
        record["startsAt"] = starts_at
    return record


def forecast_for_day(conn, day: str, place_id: str | None = None) -> dict:
    """Return Random Forest predictions for all future/configured slots on a date."""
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

    forecasts = []
    for r in rows:
        pred = predict_slot(r["place_id"], day, int(r["start_min"]), slot_id=r["id"], starts_at=r["starts_at"])
        pred["endsAt"] = r["ends_at"]
        forecasts.append(pred)

    # Also include non-bookable open spaces / gardens if filtering for all places.
    if place_id is None or place_id in ("zoo", "palace"):
        extras = [place_id] if place_id in ("zoo", "palace") else ["zoo", "palace"]
        for extra_id in extras:
            for start_min in SLOTS_MIN:
                start_local = datetime.combine(
                    datetime.strptime(day, "%Y-%m-%d").date(),
                    datetime.min.time().replace(hour=start_min // 60, minute=start_min % 60),
                    tzinfo=IST,
                )
                pred = predict_slot(extra_id, day, start_min, starts_at=clock.utc_iso(start_local))
                pred["endsAt"] = clock.utc_iso(start_local + timedelta(minutes=30))
                forecasts.append(pred)

    return {
        "asOf": clock.wall_iso(),
        "demoNow": clock.utc_iso(clock.demo_now(conn)),
        "date": day,
        "model": model_metadata(),
        "forecasts": forecasts,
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
