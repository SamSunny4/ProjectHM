"""Unified Crowd Aggregation Engine: primary-source resolution without double-counting."""

from __future__ import annotations

import json
from datetime import datetime

from .. import clock
from ..errors import ApiError


def crowd_record(
    *,
    place_id: str,
    count: int,
    capacity: int,
    source: str,
    confidence: float,
    estimated: bool,
    timestamp: str,
    simulated: bool = False,
    name: str | None = None,
    location_type: str | None = None,
    low_threshold: int = 40,
    high_threshold: int = 75,
) -> dict:
    """Format any detector output into the normalized crowd data contract."""
    safe_count = max(0, int(count))
    safe_capacity = max(1, int(capacity))
    occupancy_percent = min(100, max(0, round((safe_count / safe_capacity) * 100)))
    data_class = "simulated" if simulated or source == "simulation" else ("estimated" if estimated else "measured")
    band = (
        "Low"
        if occupancy_percent < low_threshold
        else ("Moderate" if occupancy_percent < high_threshold else "High")
    )
    return {
        "placeId": place_id,
        "name": name or place_id,
        "locationType": location_type or "museum",
        "count": safe_count,
        "capacity": safe_capacity,
        "occupancyPercent": occupancy_percent,
        "level": band,
        "thresholds": {"lowMaxPct": int(low_threshold), "moderateMaxPct": int(high_threshold)},
        "source": source,
        "confidence": round(float(confidence), 2),
        "estimated": bool(estimated),
        "dataClass": data_class,
        "timestamp": timestamp,
    }


def _qr_occupancy(conn, place_id: str) -> tuple[int, int, str | None]:
    place = conn.execute("SELECT baseline, capacity FROM places WHERE id=?", (place_id,)).fetchone()
    if place is None:
        return 0, 100, None
    row = conn.execute(
        "SELECT COALESCE(SUM(CASE direction WHEN 'entry' THEN 1 WHEN 'exit' THEN -1 ELSE 0 END), 0) AS delta, "
        "MAX(scanned_at) AS last_at "
        "FROM scan_ledger WHERE place_id=? AND result='accepted'",
        (place_id,),
    ).fetchone()
    return int(place["baseline"]) + int(row["delta"]), int(place["capacity"]), row["last_at"]


def _is_gps_demo(source: str, details: dict | None) -> bool:
    return source == "geofencing" and details is not None and "simulatedVisitors" in details


def resolve_primary_record(conn, place_id: str, now: datetime) -> dict | None:
    """Resolve one authoritative crowd reading per attraction (never sum across sources)."""
    cfg = conn.execute("SELECT * FROM attraction_sources WHERE place_id=?", (place_id,)).fetchone()
    if cfg is None:
        return None
    primary_source = cfg["primary_source"]
    low_t = int(cfg["low_threshold"]) if "low_threshold" in cfg.keys() else 40
    high_t = int(cfg["high_threshold"]) if "high_threshold" in cfg.keys() else 75
    now_iso = clock.utc_iso(now)

    if primary_source == "qr_scan":
        count, capacity, last_at = _qr_occupancy(conn, place_id)
        return crowd_record(
            place_id=place_id,
            name=cfg["name"],
            location_type=cfg["location_type"],
            count=count,
            capacity=capacity,
            source="qr_scan",
            confidence=1.0,
            estimated=False,
            timestamp=last_at or now_iso,
            low_threshold=low_t,
            high_threshold=high_t,
        )

    latest = conn.execute(
        "SELECT * FROM crowd_observations WHERE place_id=? AND source=? ORDER BY id DESC LIMIT 1",
        (place_id, primary_source),
    ).fetchone()
    if latest is not None:
        return crowd_record(
            place_id=place_id,
            name=cfg["name"],
            location_type=cfg["location_type"],
            count=latest["count"],
            capacity=latest["capacity"],
            source=latest["source"],
            confidence=latest["confidence"],
            estimated=bool(latest["estimated"]),
            timestamp=latest["observed_at"],
            simulated=_is_gps_demo(latest["source"], json.loads(latest["details_json"] or "null")),
            low_threshold=low_t,
            high_threshold=high_t,
        )

    return crowd_record(
        place_id=place_id,
        name=cfg["name"],
        location_type=cfg["location_type"],
        count=cfg["baseline"],
        capacity=cfg["capacity"],
        source="simulation",
        confidence=0.5,
        estimated=True,
        timestamp=now_iso,
        low_threshold=low_t,
        high_threshold=high_t,
    )


def crowd_snapshot(store, cache, now: datetime) -> dict:
    """Return one normalized primary CrowdRecord per configured attraction."""

    def produce() -> dict:
        with store.read() as conn:
            rows = conn.execute("SELECT place_id FROM attraction_sources ORDER BY rowid").fetchall()
            records = [
                rec
                for row in rows
                if (rec := resolve_primary_record(conn, row["place_id"], now)) is not None
            ]
            return {
                "asOf": clock.wall_iso(),
                "demoNow": clock.utc_iso(now),
                "records": records,
            }

    return cache.get("crowd", produce)


def place_diagnostics(store, place_id: str, now: datetime) -> dict:
    """Show primary reading plus auxiliary non-summed feeds for operator diagnostics."""
    with store.read() as conn:
        cfg = conn.execute("SELECT * FROM attraction_sources WHERE place_id=?", (place_id,)).fetchone()
        if cfg is None:
            raise ApiError(404, "not_found", f"attraction {place_id} not found")
        primary = resolve_primary_record(conn, place_id, now)
        by_source: dict[str, dict] = {}
        if conn.execute("SELECT 1 FROM places WHERE id=?", (place_id,)).fetchone():
            count, capacity, last_at = _qr_occupancy(conn, place_id)
            by_source["qr_scan"] = crowd_record(
                place_id=place_id,
                name=cfg["name"],
                location_type=cfg["location_type"],
                count=count,
                capacity=capacity,
                source="qr_scan",
                confidence=1.0,
                estimated=False,
                timestamp=last_at or clock.utc_iso(now),
            )
        rows = conn.execute(
            "SELECT * FROM crowd_observations WHERE place_id=? ORDER BY id DESC",
            (place_id,),
        ).fetchall()
        for row in rows:
            src = row["source"]
            if src not in by_source:
                by_source[src] = crowd_record(
                    place_id=place_id,
                    name=cfg["name"],
                    location_type=cfg["location_type"],
                    count=row["count"],
                    capacity=row["capacity"],
                    source=src,
                    confidence=row["confidence"],
                    estimated=bool(row["estimated"]),
                    timestamp=row["observed_at"],
                    simulated=_is_gps_demo(src, json.loads(row["details_json"] or "null")),
                )
        if "simulation" not in by_source:
            by_source["simulation"] = crowd_record(
                place_id=place_id,
                name=cfg["name"],
                location_type=cfg["location_type"],
                count=cfg["baseline"],
                capacity=cfg["capacity"],
                source="simulation",
                confidence=0.5,
                estimated=True,
                timestamp=clock.utc_iso(now),
            )

    return {
        "placeId": place_id,
        "name": cfg["name"],
        "locationType": cfg["location_type"],
        "primarySource": cfg["primary_source"],
        "antiDoubleCounting": True,
        "primary": primary,
        "observationsBySource": by_source,
    }


def record_observation(
    store,
    cache,
    *,
    place_id: str,
    count: int,
    source: str,
    confidence: float,
    estimated: bool = True,
    capacity: int | None = None,
    details: dict | None = None,
) -> dict:
    """Persist a sensor/CV/geofence observation, emit CDC + SSE refresh, and return primary state."""
    with store.write() as (conn, events):
        cfg = conn.execute("SELECT * FROM attraction_sources WHERE place_id=?", (place_id,)).fetchone()
        if cfg is None:
            raise ApiError(404, "not_found", f"attraction {place_id} not found")
        now = clock.demo_now(conn)
        observed_at = clock.wall_iso()
        effective_capacity = int(capacity if capacity is not None else cfg["capacity"])
        safe_count = max(0, int(count))
        pct = min(100, max(0, round((safe_count / max(1, effective_capacity)) * 100)))
        details_str = json.dumps(details, separators=(",", ":")) if details is not None else None
        conn.execute(
            "INSERT INTO crowd_observations("
            "place_id,count,capacity,occupancy_percent,source,confidence,estimated,observed_at,details_json"
            ") VALUES(?,?,?,?,?,?,?,?,?)",
            (
                place_id,
                safe_count,
                effective_capacity,
                pct,
                source,
                round(float(confidence), 2),
                int(bool(estimated)),
                observed_at,
                details_str,
            ),
        )
        primary = resolve_primary_record(conn, place_id, now)
        observation = crowd_record(
            place_id=place_id,
            name=cfg["name"],
            location_type=cfg["location_type"],
            count=safe_count,
            capacity=effective_capacity,
            source=source,
            confidence=confidence,
            estimated=estimated,
            timestamp=observed_at,
            simulated=_is_gps_demo(source, details),
        )
        events.append({"type": "refresh", "placeId": place_id, "source": source, "at": observed_at})

    cache.invalidate("crowd")
    cache.invalidate("places")
    cache.invalidate("forecast:")
    cache.invalidate("slots:")
    return {
        "accepted": True,
        "observation": observation,
        "primary": primary,
        "appliedToPrimary": bool(primary and primary["source"] == source),
    }


def summary_by_class(store, now: datetime) -> dict:
    """Aggregate source provenance counts for operator monitoring."""
    with store.read() as conn:
        rows = conn.execute("SELECT place_id FROM attraction_sources ORDER BY rowid").fetchall()
        records = [
            rec
            for row in rows
            if (rec := resolve_primary_record(conn, row["place_id"], now)) is not None
        ]
    counts = {"measured": 0, "estimated": 0, "simulated": 0}
    for rec in records:
        counts[rec["dataClass"]] = counts.get(rec["dataClass"], 0) + 1
    return {
        "attractions": len(records),
        "byDataClass": counts,
        "sources": {
            r["placeId"]: {
                "source": r["source"],
                "dataClass": r["dataClass"],
                "confidence": r["confidence"],
            }
            for r in records
        },
    }
