"""Gate validation: signature, venue, timing and one-way ticket transitions."""

from __future__ import annotations

import json
import logging
import time
from datetime import datetime

from .. import clock
from . import policy
from .places import level, occupancy

log = logging.getLogger("roamio.gate")

REASONS = {
    "invalid_signature": "Invalid QR signature",
    "unknown_ticket": "Unknown ticket",
    "wrong_venue": "Wrong venue for this ticket",
    "cancelled": "Booking has been cancelled",
    "early_entry": "Too early for this entry window",
    "expired_entry": "Entry window has closed",
    "repeat_entry": "Ticket already entered",
    "exit_before_entry": "No entry recorded for this ticket",
    "repeat_exit": "Ticket already exited",
    "invalid_direction": "Unknown scan direction",
}


def _parse(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def _snapshot(conn, place_id: str) -> dict:
    place = conn.execute("SELECT capacity FROM places WHERE id=?", (place_id,)).fetchone()
    src = conn.execute(
        "SELECT low_threshold, high_threshold FROM attraction_sources WHERE place_id=?",
        (place_id,),
    ).fetchone()
    low_t = int(src["low_threshold"]) if src is not None else 40
    high_t = int(src["high_threshold"]) if src is not None else 75
    value = occupancy(conn, place_id)
    return {
        "placeId": place_id,
        "occupancy": value,
        "capacity": place["capacity"],
        "level": level(value, place["capacity"], low_t, high_t),
    }


def _reject(
    conn,
    ticket_id,
    place_id,
    direction,
    code,
    actor,
    latency_ms,
    now,
    *,
    reason_override: str | None = None,
) -> dict:
    at = clock.utc_iso(now)
    conn.execute(
        "INSERT INTO scan_ledger(ticket_id,place_id,direction,result,reason,actor,latency_ms,scanned_at) "
        "VALUES(?,?,?,?,?,?,?,?)",
        (ticket_id, place_id, direction, "rejected", code, actor, latency_ms, at),
    )
    snapshot = _snapshot(conn, place_id)
    log.warning(
        json.dumps(
            {
                "event": "scan_rejected",
                "reason": code,
                "placeId": place_id,
                "direction": direction,
                "latencyMs": round(latency_ms, 2),
            }
        )
    )
    return {
        "accepted": False,
        "result": "rejected",
        "reason": reason_override or REASONS.get(code, code),
        "code": code,
        "ticketStatus": None,
        "occupancy": snapshot["occupancy"],
        "snapshot": snapshot,
    }


def run_scan(store, signer, cache, metrics, actor: str, body) -> dict:
    started = time.perf_counter()
    payload = signer.verify(body.token)

    with store.write() as (conn, events):
        now = clock.demo_now(conn)
        place_id, ticket_id, direction = body.placeId, None, body.direction

        if payload is None:
            latency = (time.perf_counter() - started) * 1000
            result = _reject(conn, None, place_id, direction, "invalid_signature", actor, latency, now)
            metrics.scan(False, latency)
            return result

        ticket_id = payload.get("id")
        ticket = conn.execute("SELECT * FROM tickets WHERE id=?", (ticket_id,)).fetchone()
        reason_override = None
        if ticket is None:
            code = "unknown_ticket"
        elif ticket["place_id"] != place_id:
            code = "wrong_venue"
        elif (
            ticket["booking_ref"]
            and conn.execute("SELECT status FROM bookings WHERE ref=?", (ticket["booking_ref"],)).fetchone()["status"]
            == "cancelled"
        ):
            code = "cancelled"
        elif direction == "entry":
            slot_row = conn.execute(
                "SELECT day, starts_at, ends_at FROM slots WHERE id=?", (ticket["slot_id"],)
            ).fetchone()
            start = slot_row["starts_at"] if slot_row else "9999-01-01T00:00:00Z"
            end = slot_row["ends_at"] if slot_row else "0001-01-01T00:00:00Z"
            slot_day = slot_row["day"] if slot_row else clock.utc_iso(now)[:10]
            open_str, close_str = policy.location_hours(policy.rules(conn), place_id)
            open_dt, close_dt = policy.day_bounds(slot_day, open_str, close_str)
            if ticket["status"] != "issued":
                code = "repeat_entry"
            elif now < _parse(start) or now < open_dt:
                code = "early_entry"
            elif now > close_dt:
                code = "expired_entry"
                reason_override = "Booking invalid after venue closing time"
            elif now > _parse(end):
                code = "expired_entry"
                reason_override = "Entry window closed — booking invalid"
            else:
                code = None
        elif direction == "exit":
            if ticket["status"] == "issued":
                code = "exit_before_entry"
            elif ticket["status"] == "exited":
                code = "repeat_exit"
            else:
                code = None
        else:
            code = "invalid_direction"

        latency = (time.perf_counter() - started) * 1000
        if code is not None:
            result = _reject(
                conn,
                ticket_id,
                place_id,
                direction,
                code,
                actor,
                latency,
                now,
                reason_override=reason_override,
            )
            metrics.scan(False, latency)
            return result

        status = "entered" if direction == "entry" else "exited"
        if direction == "entry":
            conn.execute(
                "UPDATE tickets SET status=?, entered_at=? WHERE id=?",
                (status, clock.utc_iso(now), ticket_id),
            )
        else:
            conn.execute(
                "UPDATE tickets SET status=?, exited_at=? WHERE id=?",
                (status, clock.utc_iso(now), ticket_id),
            )
        conn.execute(
            "INSERT INTO scan_ledger(ticket_id,place_id,direction,result,reason,actor,latency_ms,scanned_at) "
            "VALUES(?,?,?,?,NULL,?,?,?)",
            (ticket_id, place_id, direction, "accepted", actor, latency, clock.utc_iso(now)),
        )
        events.append(
            {
                "type": "refresh",
                "placeId": place_id,
                "direction": direction,
                "at": clock.utc_iso(now),
            }
        )
        metrics.scan(True, latency)
        snapshot = _snapshot(conn, place_id)
        result = {
            "accepted": True,
            "result": "accepted",
            "reason": "Entry accepted" if direction == "entry" else "Exit accepted",
            "code": None,
            "ticketStatus": status,
            "occupancy": snapshot["occupancy"],
            "snapshot": snapshot,
        }

    cache.invalidate("places")
    cache.invalidate("crowd")
    cache.invalidate("forecast:")
    cache.invalidate("slots:")
    log.info(
        json.dumps(
            {
                "event": "scan_accepted",
                "placeId": place_id,
                "direction": direction,
                "latencyMs": round(latency, 2),
                "occupancy": result["occupancy"],
            }
        )
    )
    return result
