"""Operator queries, sales controls, cancellation and operational metrics."""

from __future__ import annotations

import json
from datetime import timedelta

from .. import clock
from ..config import IST
from ..errors import ApiError
from ..seed import ensure_inventory
from . import crowd, forecast, policy
from .places import allocated, occupancy
from .policy import rules


def _qr_status(status: str) -> str:
    return {
        "issued": "valid",
        "entered": "used",
        "exited": "used",
        "cancelled": "void",
        "invalid": "invalid",
    }.get(status, "unknown")


def _legs(conn, ref: str, now=None, policy_rules=None) -> list[dict]:
    now = now or clock.demo_now(conn)
    policy_rules = policy_rules or rules(conn)
    rows = conn.execute(
        "SELECT t.*, s.day, s.starts_at, s.ends_at, s.capacity AS slot_capacity "
        "FROM tickets t JOIN slots s ON s.id=t.slot_id WHERE t.booking_ref=? ORDER BY t.rowid",
        (ref,),
    ).fetchall()
    legs = []
    for r in rows:
        eff_status, invalid_reason = policy.effective_ticket_status(
            r["status"],
            r["day"],
            r["ends_at"],
            r["place_id"],
            policy_rules,
            now,
        )
        legs.append(
            {
                "ticketId": r["id"],
                "placeId": r["place_id"],
                "slotId": r["slot_id"],
                "day": r["day"],
                "startsAt": r["starts_at"],
                "endsAt": r["ends_at"],
                "status": eff_status,
                "invalidReason": invalid_reason,
                "qrStatus": _qr_status(eff_status),
                "slotAllocated": allocated(conn, r["slot_id"]),
                "slotCapacity": r["slot_capacity"],
            }
        )
    return legs


def _booking_view(conn, row, now=None, policy_rules=None) -> dict:
    legs = _legs(conn, row["ref"], now, policy_rules)
    return {
        "ref": row["ref"],
        "visitorId": row["visitor_id"],
        "product": row["product"],
        "totalPaise": row["total_paise"],
        "status": policy.effective_booking_status(row["status"], legs),
        "createdAt": row["created_at"],
        "legs": legs,
    }


def search_bookings(
    store,
    ref: str | None,
    place_id: str | None,
    day: str | None,
    slot_id: str | None,
    status: str | None,
    limit: int,
) -> dict:
    clauses, params = [], []
    if ref:
        clauses.append("b.ref LIKE ?")
        params.append(f"%{ref}%")
    if status == "cancelled":
        clauses.append("b.status='cancelled'")
    elif status in ("confirmed", "invalid"):
        clauses.append("b.status='confirmed'")
    # Fixed clause strings; user input is always passed as a bound parameter.
    filters = (
        (
            place_id,
            "EXISTS (SELECT 1 FROM tickets t JOIN slots s ON s.id=t.slot_id "
            "WHERE t.booking_ref=b.ref AND t.place_id=?)",
        ),
        (day, "EXISTS (SELECT 1 FROM tickets t JOIN slots s ON s.id=t.slot_id WHERE t.booking_ref=b.ref AND s.day=?)"),
        (
            slot_id,
            "EXISTS (SELECT 1 FROM tickets t JOIN slots s ON s.id=t.slot_id WHERE t.booking_ref=b.ref AND t.slot_id=?)",
        ),
    )
    for value, clause in filters:
        if value:
            clauses.append(clause)
            params.append(value)
    parts = ["SELECT b.* FROM bookings b"]
    if clauses:
        parts.append("WHERE " + " AND ".join(clauses))
    parts.append("ORDER BY b.rowid DESC")
    if status not in ("confirmed", "invalid"):
        parts.append("LIMIT ?")
        params.append(limit)
    with store.read() as conn:
        now = clock.demo_now(conn)
        policy_rules = rules(conn)
        rows = conn.execute(" ".join(parts), tuple(params)).fetchall()
        items = [_booking_view(conn, r, now, policy_rules) for r in rows]
        if status in ("confirmed", "invalid"):
            items = [item for item in items if item["status"] == status][:limit]
    return {"demoData": True, "count": len(items), "bookings": items}


def booking_detail(store, ref: str) -> dict:
    with store.read() as conn:
        row = conn.execute("SELECT * FROM bookings WHERE ref=?", (ref,)).fetchone()
        if row is None:
            raise ApiError(404, "not_found", f"booking {ref} not found")
        detail = _booking_view(conn, row)
        audits = conn.execute(
            "SELECT id,actor,action,target,reason,before_json,after_json,at FROM audit_log "
            "WHERE target=? ORDER BY id DESC",
            (ref,),
        ).fetchall()
        history = [
            {
                "id": a["id"],
                "actor": a["actor"],
                "action": a["action"],
                "target": a["target"],
                "reason": a["reason"],
                "before": json.loads(a["before_json"]) if a["before_json"] else None,
                "after": json.loads(a["after_json"]) if a["after_json"] else None,
                "at": a["at"],
            }
            for a in audits
        ]
        detail["history"] = history
        detail["audit"] = history  # backward-compatible alias
    return detail


def audit_entries(
    store,
    target: str | None = None,
    action: str | None = None,
    limit: int = 100,
) -> dict:
    """Return recent operator audit log records across bookings, slots, and venue days."""
    clauses, params = [], []
    if target:
        clauses.append("target LIKE ?")
        params.append(f"%{target}%")
    if action:
        clauses.append("action=?")
        params.append(action)
    parts = ["SELECT id,actor,action,target,reason,before_json,after_json,at FROM audit_log"]
    if clauses:
        parts.append("WHERE " + " AND ".join(clauses))
    parts.append("ORDER BY id DESC LIMIT ?")
    with store.read() as conn:
        rows = conn.execute(" ".join(parts), (*params, limit)).fetchall()
    entries = [
        {
            "id": a["id"],
            "actor": a["actor"],
            "action": a["action"],
            "target": a["target"],
            "reason": a["reason"],
            "before": json.loads(a["before_json"]) if a["before_json"] else None,
            "after": json.loads(a["after_json"]) if a["after_json"] else None,
            "at": a["at"],
        }
        for a in rows
    ]
    return {"demoData": True, "count": len(entries), "entries": entries}


def _audit(conn, actor: str, action: str, target: str, reason: str, before, after) -> None:
    conn.execute(
        "INSERT INTO audit_log(actor,action,target,reason,before_json,after_json,at) VALUES(?,?,?,?,?,?,?)",
        (actor, action, target, reason, json.dumps(before), json.dumps(after), clock.wall_iso()),
    )


def patch_slot(store, cache, slot_id: str, body, actor: str) -> dict:
    with store.write() as (conn, events):
        slot = conn.execute("SELECT * FROM slots WHERE id=?", (slot_id,)).fetchone()
        if slot is None:
            raise ApiError(404, "not_found", f"slot {slot_id} not found")
        used = allocated(conn, slot_id)
        before = {
            "blocked": bool(slot["blocked"]),
            "capacity": slot["capacity"],
            "blockReason": slot["block_reason"],
        }
        after = dict(before)

        if body.capacity is not None:
            if body.capacity < 0:
                raise ApiError(422, "invalid_capacity", "capacity cannot be negative")
            if body.capacity < used:
                raise ApiError(422, "invalid_capacity", "capacity cannot be below allocated seats")
            after["capacity"] = body.capacity
        if body.blocked is not None:
            after["blocked"] = body.blocked
            after["blockReason"] = body.reason if body.blocked else None
        if body.blocked is None and body.capacity is None:
            raise ApiError(422, "no_changes", "provide blocked or capacity")

        conn.execute(
            "UPDATE slots SET blocked=?, block_reason=?, capacity=? WHERE id=?",
            (
                int(bool(after["blocked"])),
                after["blockReason"],
                after["capacity"],
                slot_id,
            ),
        )
        affected = conn.execute(
            "SELECT COUNT(DISTINCT booking_ref) AS n FROM tickets WHERE slot_id=? AND status='issued'",
            (slot_id,),
        ).fetchone()["n"]
        _audit(conn, actor, "slot_updated", slot_id, body.reason, before, after)
        events.append({"type": "refresh", "placeId": slot["place_id"], "at": clock.wall_iso()})
        result = {
            "id": slot_id,
            "placeId": slot["place_id"],
            "day": slot["day"],
            "blocked": after["blocked"],
            "blockReason": after["blockReason"],
            "capacity": after["capacity"],
            "allocated": used,
            "remaining": max(0, after["capacity"] - used),
            "affectedBookings": affected,
        }
    cache.invalidate("places")
    cache.invalidate(f"slots:{slot['day']}")
    return result


def set_day_block(store, cache, place_id: str, day: str, body, actor: str) -> dict:
    with store.write() as (conn, events):
        place = conn.execute("SELECT id FROM places WHERE id=?", (place_id,)).fetchone()
        if place is None:
            raise ApiError(404, "not_found", f"place {place_id} not found")
        row = conn.execute(
            "SELECT blocked,reason FROM date_blocks WHERE place_id=? AND day=?", (place_id, day)
        ).fetchone()
        before = {
            "blocked": bool(row["blocked"]) if row else False,
            "reason": row["reason"] if row else None,
        }
        conn.execute(
            "INSERT INTO date_blocks(place_id,day,blocked,reason,updated_at) VALUES(?,?,?,?,?) "
            "ON CONFLICT(place_id,day) DO UPDATE SET blocked=excluded.blocked, reason=excluded.reason, "
            "updated_at=excluded.updated_at",
            (place_id, day, int(bool(body.blocked)), body.reason, clock.wall_iso()),
        )
        affected = conn.execute(
            "SELECT COUNT(DISTINCT t.booking_ref) AS n FROM tickets t JOIN slots s ON s.id=t.slot_id "
            "WHERE s.place_id=? AND s.day=? AND t.status='issued'",
            (place_id, day),
        ).fetchone()["n"]
        _audit(
            conn,
            actor,
            "day_block_updated",
            f"{place_id}:{day}",
            body.reason,
            before,
            {"blocked": bool(body.blocked), "reason": body.reason},
        )
        events.append({"type": "refresh", "placeId": place_id, "at": clock.wall_iso()})
        result = {
            "placeId": place_id,
            "day": day,
            "blocked": bool(body.blocked),
            "reason": body.reason,
            "affectedBookings": affected,
        }
    cache.invalidate("places")
    cache.invalidate(f"slots:{day}")
    return result


def cancel_booking(store, cache, ref: str, body, actor: str) -> dict:
    with store.write() as (conn, events):
        row = conn.execute("SELECT * FROM bookings WHERE ref=?", (ref,)).fetchone()
        if row is None:
            raise ApiError(404, "not_found", f"booking {ref} not found")
        if row["status"] == "cancelled":
            raise ApiError(409, "already_cancelled", "booking is already cancelled")
        tickets = conn.execute("SELECT * FROM tickets WHERE booking_ref=?", (ref,)).fetchall()
        if any(t["status"] in ("entered", "exited") for t in tickets):
            raise ApiError(409, "booking_partly_used", "a used booking cannot be cancelled")
        conn.execute("UPDATE bookings SET status='cancelled' WHERE ref=?", (ref,))
        conn.execute("UPDATE tickets SET status='cancelled' WHERE booking_ref=?", (ref,))
        _audit(
            conn,
            actor,
            "booking_cancelled",
            ref,
            body.reason,
            {"status": "confirmed"},
            {"status": "cancelled"},
        )
        for t in tickets:
            events.append({"type": "refresh", "placeId": t["place_id"], "at": clock.wall_iso()})
        detail = _booking_view(conn, conn.execute("SELECT * FROM bookings WHERE ref=?", (ref,)).fetchone())
    cache.invalidate("places")
    for leg in detail["legs"]:
        cache.invalidate(f"slots:{leg['day']}")
    return detail


def metrics_snapshot(store, cache, bus, metrics, now) -> dict:
    forecast.history(store)
    with store.read() as conn:
        metadata = forecast.model_metadata(conn)
    with store.read() as conn:
        places = conn.execute("SELECT * FROM places").fetchall()
        occupancy_rows = [
            {"placeId": p["id"], "occupancy": occupancy(conn, p["id"]), "capacity": p["capacity"]} for p in places
        ]
        bookings = conn.execute("SELECT status,COUNT(*) AS n FROM bookings GROUP BY status").fetchall()
        counts = {r["status"]: r["n"] for r in bookings}
        slot_pauses = conn.execute("SELECT COUNT(*) AS n FROM slots WHERE blocked=1").fetchone()["n"]
        day_pauses = conn.execute("SELECT COUNT(*) AS n FROM date_blocks WHERE blocked=1").fetchone()["n"]
        ledger = conn.execute("SELECT result,COUNT(*) AS n FROM scan_ledger GROUP BY result").fetchall()
        scan_counts = {r["result"]: r["n"] for r in ledger}
        committed = conn.execute("SELECT COUNT(*) AS n FROM change_log").fetchone()["n"]
        unpublished = conn.execute("SELECT COUNT(*) AS n FROM change_log WHERE published=0").fetchone()["n"]
        crowd_committed = conn.execute("SELECT COUNT(*) AS n FROM crowd_change_log").fetchone()["n"]
        crowd_unpublished = conn.execute("SELECT COUNT(*) AS n FROM crowd_change_log WHERE published=0").fetchone()["n"]
    snapshot = metrics.snapshot()
    cache_stats = cache.stats()
    accepted = scan_counts.get("accepted", 0)
    rejected = scan_counts.get("rejected", 0)
    # The first block matches contracts/demo.json Metrics; extra keys are diagnostics.
    return {
        "bookings": counts.get("confirmed", 0),
        "pausedSlots": slot_pauses,
        "acceptedScans": accepted,
        "rejectedScans": rejected,
        "latencyMs": snapshot["recentScanLatencyMsAvg"],
        "feedAgeSec": snapshot["feedAgeSeconds"] if snapshot["feedAgeSeconds"] is not None else 0,
        "alert": snapshot["rejectionAlert"],
        "cacheHits": cache_stats["hits"],
        "asOf": clock.wall_iso(),
        "demoNow": clock.utc_iso(now),
        "demoData": True,
        "occupancy": occupancy_rows,
        "bookingCounts": {
            "confirmed": counts.get("confirmed", 0),
            "cancelled": counts.get("cancelled", 0),
        },
        "pausedDays": day_pauses,
        "scans": {
            "accepted": accepted,
            "rejected": rejected,
            "recentLatencyMsAvg": snapshot["recentScanLatencyMsAvg"],
        },
        "rejectionAlert": snapshot["rejectionAlert"],
        "feedAgeSeconds": snapshot["feedAgeSeconds"],
        "cache": cache_stats,
        "events": bus.status(),
        "cdc": {"committed": committed, "unpublished": unpublished},
        "crowdCdc": {"committed": crowd_committed, "unpublished": crowd_unpublished},
        "crowdSources": crowd.summary_by_class(store, now),
        "forecastModel": metadata,
    }


def save_rules(store, cache, body, actor):
    reason = body.reason.strip()
    if not reason:
        raise ApiError(422, "missing_reason", "Enter a reason.")
    with store.write() as (conn, events):
        before = rules(conn)
        if before["revision"] != body.revision:
            raise ApiError(409, "stale_rules", "Booking settings changed. Go back and review the latest values.")
        after = body.model_dump(exclude={"reason"})
        if body.locationHours is None:
            after["locationHours"] = before["locationHours"]
        else:
            known_places = {r["id"] for r in conn.execute("SELECT id FROM places").fetchall()}
            unknown = set(after["locationHours"]) - known_places
            if unknown:
                raise ApiError(422, "unknown_place", f"Unknown location: {', '.join(sorted(unknown))}")
            after["locationHours"] = {**before["locationHours"], **after["locationHours"]}
        after["closedWeekdays"] = sorted(set(after["closedWeekdays"]))
        after["revision"] += 1
        today = clock.demo_now(conn).astimezone(IST).date()
        target_days = {(today + timedelta(days=offset)).isoformat() for offset in range(after["maxDaysAhead"] + 1)}
        existing_days = {
            r["day"]
            for r in conn.execute(
                "SELECT DISTINCT day FROM slots WHERE day >= ?", (today.isoformat(),)
            ).fetchall()
        }
        for day_str in sorted(target_days | existing_days):
            ensure_inventory(conn, day_str, after["locationHours"])
        conn.execute(
            "INSERT INTO meta(key,value) VALUES('booking_rules',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (json.dumps(after),),
        )
        _audit(conn, actor, "booking_rules", "booking_rules", reason, before, after)
        events.append({"type": "refresh", "at": clock.wall_iso()})
    cache.invalidate("places")
    cache.invalidate("slots:")
    cache.invalidate("forecast:")
    return after


def _staff_view(conn, row) -> dict:
    scans_n = conn.execute("SELECT COUNT(*) AS n FROM scan_ledger WHERE actor=?", (row["id"],)).fetchone()["n"]
    return {
        "id": row["id"],
        "username": row["username"],
        "displayName": row["display_name"],
        "role": row["role"],
        "active": bool(row["active"]),
        "createdAt": row["created_at"],
        "scanCount": int(scans_n),
    }


def list_staff(store) -> dict:
    with store.read() as conn:
        rows = conn.execute(
            "SELECT id, username, display_name, role, active, created_at "
            "FROM users WHERE role='staff' ORDER BY created_at DESC, username"
        ).fetchall()
        return {"staff": [_staff_view(conn, r) for r in rows]}


def create_staff(store, settings, body, actor: str) -> dict:
    import secrets
    import sqlite3

    from .. import auth

    clean_username = body.username.strip()
    if clean_username.lower() == settings.operator_user.lower():
        raise ApiError(409, "username_taken", "that username is already taken")
    clean_name = (body.displayName or "").strip() or clean_username
    staff_id = f"st-{secrets.token_hex(8)}"
    pw_hash = auth.hash_password(body.password)
    created_at = clock.wall_iso()
    try:
        with store.write() as (conn, _):
            conn.execute(
                "INSERT INTO users(id,username,display_name,role,active,password_hash,created_at) "
                "VALUES(?,?,?,?,1,?,?)",
                (staff_id, clean_username, clean_name, "staff", pw_hash, created_at),
            )
            _audit(
                conn,
                actor,
                "staff_created",
                staff_id,
                f"Created scanner staff @{clean_username}",
                None,
                {"username": clean_username, "displayName": clean_name, "active": True},
            )
            row = conn.execute(
                "SELECT id, username, display_name, role, active, created_at FROM users WHERE id=?",
                (staff_id,),
            ).fetchone()
            return _staff_view(conn, row)
    except sqlite3.IntegrityError:
        raise ApiError(409, "username_taken", "an account with that username already exists") from None


def update_staff(store, staff_id: str, body, actor: str) -> dict:
    from .. import auth

    reason = body.reason.strip()
    if not reason:
        raise ApiError(422, "missing_reason", "Enter a reason.")
    if body.active is None and body.displayName is None and body.password is None:
        raise ApiError(422, "no_changes", "provide active, displayName, or password")
    with store.write() as (conn, _):
        row = conn.execute(
            "SELECT id, username, display_name, role, active, created_at FROM users WHERE id=? AND role='staff'",
            (staff_id,),
        ).fetchone()
        if row is None:
            raise ApiError(404, "not_found", f"staff member {staff_id} not found")
        before = {"displayName": row["display_name"], "active": bool(row["active"])}
        new_name = (body.displayName or "").strip() or row["display_name"]
        new_active = int(bool(body.active)) if body.active is not None else int(row["active"])
        if body.password is not None:
            conn.execute(
                "UPDATE users SET display_name=?, active=?, password_hash=? WHERE id=?",
                (new_name, new_active, auth.hash_password(body.password), staff_id),
            )
        else:
            conn.execute(
                "UPDATE users SET display_name=?, active=? WHERE id=?",
                (new_name, new_active, staff_id),
            )
        if not new_active:
            conn.execute("DELETE FROM sessions WHERE visitor_id=?", (staff_id,))
        after = {
            "displayName": new_name,
            "active": bool(new_active),
            **({"passwordReset": True} if body.password is not None else {}),
        }
        _audit(conn, actor, "staff_updated", staff_id, reason, before, after)
        updated = conn.execute(
            "SELECT id, username, display_name, role, active, created_at FROM users WHERE id=?",
            (staff_id,),
        ).fetchone()
        return _staff_view(conn, updated)
