"""Map and slot read models."""

from __future__ import annotations

from fastapi import APIRouter, Request

from .. import clock
from ..errors import ApiError
from ..services import forecast, places
from ..walk import read_walk

router = APIRouter(tags=["explore"])

_SQLITE_TABLE_COUNTS: tuple[tuple[str, str], ...] = (
    ("places", "SELECT COUNT(*) FROM places"),
    ("slots", "SELECT COUNT(*) FROM slots"),
    ("date_blocks", "SELECT COUNT(*) FROM date_blocks"),
    ("users", "SELECT COUNT(*) FROM users"),
    ("sessions", "SELECT COUNT(*) FROM sessions"),
    ("bookings", "SELECT COUNT(*) FROM bookings"),
    ("tickets", "SELECT COUNT(*) FROM tickets"),
    ("scan_ledger", "SELECT COUNT(*) FROM scan_ledger"),
    ("audit_log", "SELECT COUNT(*) FROM audit_log"),
    ("change_log", "SELECT COUNT(*) FROM change_log"),
    ("attraction_sources", "SELECT COUNT(*) FROM attraction_sources"),
    ("crowd_observations", "SELECT COUNT(*) FROM crowd_observations"),
    ("geofence_pings", "SELECT COUNT(*) FROM geofence_pings"),
    ("crowd_change_log", "SELECT COUNT(*) FROM crowd_change_log"),
    ("synthetic_history", "SELECT COUNT(*) FROM synthetic_history"),
    ("venue_events", "SELECT COUNT(*) FROM venue_events"),
    ("crowd_feedback", "SELECT COUNT(*) FROM crowd_feedback"),
)


def _now(store) -> object:
    with store.read() as conn:
        return clock.demo_now(conn)


def _day(store, requested: str | None) -> str:
    if requested:
        try:
            from datetime import date

            date.fromisoformat(requested)
        except ValueError:
            raise ApiError(422, "invalid_date", "date must be YYYY-MM-DD") from None
        return requested
    with store.read() as conn:
        row = conn.execute("SELECT value FROM meta WHERE key='day1'").fetchone()
    return row["value"] if row else ""


@router.get("/places", summary="Crowd levels for the three landmarks")
def get_places(request: Request) -> dict:
    app = request.app
    return places.places_snapshot(app.state.store, app.state.cache, _now(app.state.store))


@router.get("/slots", summary="Timed inventory and eligible city-pass pairs")
def get_slots(request: Request, date: str | None = None) -> dict:
    app = request.app
    day = _day(app.state.store, date)
    if not day:
        raise ApiError(503, "not_seeded", "run the reset command first")
    return places.slots_snapshot(app.state.store, app.state.cache, day, _now(app.state.store))


@router.get("/demo/db", summary="Non-PII live SQLite, TinyDB, cache and ML model inspection for presentation")
def get_demo_db(request: Request) -> dict:
    app = request.app
    forecast.history(app.state.store)
    with app.state.store.read() as conn:
        counts = [{"table": name, "rows": int(conn.execute(sql).fetchone()[0])} for name, sql in _SQLITE_TABLE_COUNTS]
        samples = {
            "places": [
                dict(r)
                for r in conn.execute(
                    "SELECT id,name,capacity,baseline,wait_min,bookable FROM places ORDER BY id"
                ).fetchall()
            ],
            "attraction_sources": [
                dict(r)
                for r in conn.execute(
                    "SELECT place_id,primary_source,capacity,low_threshold,high_threshold,updated_at "
                    "FROM attraction_sources ORDER BY place_id"
                ).fetchall()
            ],
            "crowd_observations": [
                dict(r)
                for r in conn.execute(
                    "SELECT id,place_id,count,capacity,occupancy_percent,source,confidence,estimated,observed_at "
                    "FROM crowd_observations ORDER BY id DESC LIMIT 6"
                ).fetchall()
            ],
            "slots": [
                dict(r)
                for r in conn.execute(
                    "SELECT id,place_id,day,starts_at,capacity,blocked FROM slots ORDER BY day,start_min LIMIT 8"
                ).fetchall()
            ],
            "change_log": [
                dict(r)
                for r in conn.execute(
                    "SELECT id,scan_id,place_id,direction,committed_at,published "
                    "FROM change_log ORDER BY id DESC LIMIT 6"
                ).fetchall()
            ],
            "crowd_change_log": [
                dict(r)
                for r in conn.execute(
                    "SELECT id,obs_id,place_id,source,committed_at,published "
                    "FROM crowd_change_log ORDER BY id DESC LIMIT 6"
                ).fetchall()
            ],
            "venue_events": [
                dict(r)
                for r in conn.execute(
                    "SELECT id,name,place_id,day,start_min,end_min,boost "
                    "FROM venue_events ORDER BY day,start_min LIMIT 6"
                ).fetchall()
            ],
            "synthetic_history": [
                dict(r)
                for r in conn.execute(
                    "SELECT day,place_id,hour,temperature_c,rain_mm,occupancy_pct "
                    "FROM synthetic_history ORDER BY day DESC, hour DESC LIMIT 6"
                ).fetchall()
            ],
        }
        model = forecast.model_metadata(conn)
    return {
        "sqlite": {
            "engine": "SQLite WAL",
            "tables": counts,
            "totalRows": sum(t["rows"] for t in counts),
            "samples": samples,
        },
        "tinydb": {
            "engine": "TinyDB",
            "file": "guide.json",
            "walk": read_walk(app.state.settings),
        },
        "cache": app.state.cache.stats(),
        "bus": app.state.bus.status(),
        "forecastModel": model,
    }
