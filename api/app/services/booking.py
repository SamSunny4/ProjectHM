"""Transactional reservation, signed tickets, idempotency and the wallet."""

from __future__ import annotations

import hashlib
import json
import secrets
from datetime import datetime

from .. import clock
from ..errors import ApiError
from ..security import token_hash
from . import policy
from .places import allocated, day_blocked


def fingerprint(product: str, slot_ids: list[str]) -> str:
    canonical = json.dumps({"product": product, "slotIds": sorted(slot_ids)}, sort_keys=True)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def ticket_token(signer, row) -> str:
    """Tokens are deterministic for a ticket, so idempotent retries return the same QR."""
    return signer.sign({"id": row["id"], "ref": row["booking_ref"], "slot": row["slot_id"], "place": row["place_id"]})


def _ticket_view(
    ticket,
    slot,
    signer,
    include_token: bool,
    *,
    now: datetime | None = None,
    policy_rules: dict | None = None,
) -> dict:
    # A used ticket keeps its QR so the operator can record the matching exit.
    keys = ticket.keys() if hasattr(ticket, "keys") else ()
    raw_status = ticket["status"]
    invalid_reason = None
    eff_status = raw_status
    if now is not None and policy_rules is not None and "day" in keys:
        eff_status, invalid_reason = policy.effective_ticket_status(
            raw_status,
            ticket["day"],
            slot["ends_at"],
            ticket["place_id"],
            policy_rules,
            now,
        )
    show = include_token and eff_status not in ("cancelled", "invalid")
    return {
        "id": ticket["id"],
        "bookingRef": ticket["booking_ref"],
        "slotId": ticket["slot_id"],
        "placeId": ticket["place_id"],
        "startsAt": slot["starts_at"],
        "endsAt": slot["ends_at"],
        "status": eff_status,
        "invalidReason": invalid_reason,
        "exitedAt": ticket["exited_at"] if "exited_at" in keys else None,
        "crowdRating": ticket["crowd_rating"] if "crowd_rating" in keys else None,
        "facePaise": ticket["face_paise"],
        "qrToken": ticket_token(signer, ticket) if show else None,
    }


def create_booking(store, signer, session, body, idempotency_key: str | None, cache, metrics) -> dict:
    if not idempotency_key:
        raise ApiError(422, "idempotency_required", "Idempotency-Key header is required")
    fp = fingerprint(body.product, body.slotIds)
    visitor_id = session["visitor_id"]

    with store.write() as (conn, events):
        existing = conn.execute(
            "SELECT * FROM bookings WHERE visitor_id=? AND idempotency_key=?",
            (visitor_id, idempotency_key),
        ).fetchone()
        if existing is not None:
            if existing["fingerprint"] != fp:
                raise ApiError(409, "idempotency_conflict", "idempotency key reused for a different request")
            rows = conn.execute(
                "SELECT t.*, s.starts_at, s.ends_at FROM tickets t "
                "JOIN slots s ON s.id=t.slot_id WHERE t.booking_ref=? ORDER BY t.rowid",
                (existing["ref"],),
            ).fetchall()
            return {
                "ref": existing["ref"],
                "product": existing["product"],
                "totalPaise": existing["total_paise"],
                "status": existing["status"],
                "replayed": True,
                "tickets": [_ticket_view(r, r, signer, True) for r in rows],
            }

        slots = []
        for slot_id in body.slotIds:
            slot = conn.execute("SELECT * FROM slots WHERE id=?", (slot_id,)).fetchone()
            if slot is None:
                raise ApiError(422, "unknown_slot", f"unknown slot {slot_id}")
            slots.append(slot)

        product = body.product
        if product == "single" and len(slots) != 1:
            raise ApiError(422, "invalid_booking", "a single ticket needs exactly one slot")
        if product == "pass":
            if len(slots) != 2:
                raise ApiError(422, "invalid_booking", "a city pass needs exactly two slots")
            if slots[0]["place_id"] == slots[1]["place_id"]:
                raise ApiError(422, "invalid_pair", "a city pass must pair different venues")
            if not any(
                {p["slotIds"][0], p["slotIds"][1]} == {s["id"] for s in slots} for p in _pairs(conn, slots[0]["day"])
            ):
                raise ApiError(422, "invalid_pair", "this is not an eligible pass pairing")

        now = clock.demo_now(conn)
        rules = policy.rules(conn)
        if product == "pass" and not rules["passEnabled"]:
            raise ApiError(409, "pass_disabled", "City Pass sales are paused. Choose single entry.")
        for slot in slots:
            issue = policy.restriction(rules, slot, now)
            if issue:
                raise ApiError(409, issue, policy.MESSAGES[issue])
            if day_blocked(conn, slot["place_id"], slot["day"]) or slot["blocked"]:
                # Public error hides the operator's reason.
                raise ApiError(409, "slot_blocked", "Sales are paused for this time.")
            if now > datetime.fromisoformat(slot["ends_at"].replace("Z", "+00:00")):
                raise ApiError(409, "slot_expired", "This entry window has closed.")
            if allocated(conn, slot["id"]) >= slot["capacity"]:
                raise ApiError(409, "sold_out", "This time slot is full.")

        total = (
            13000
            if product == "pass"
            else int(
                conn.execute("SELECT price_paise FROM places WHERE id=?", (slots[0]["place_id"],)).fetchone()[
                    "price_paise"
                ]
            )
        )

        ref = f"RIQ-{secrets.token_hex(4).upper()}"
        created_at = clock.wall_iso()
        conn.execute(
            "INSERT INTO bookings(ref,visitor_id,product,total_paise,status,idempotency_key,fingerprint,"
            "created_at) VALUES(?,?,?,?,?,?,?,?)",
            (ref, visitor_id, product, total, "confirmed", idempotency_key, fp, created_at),
        )
        issued = []
        leg_face = total if product == "single" else 0  # bundle total is authoritative
        for slot in slots:
            tid = f"TK-{secrets.token_hex(9).upper()}"
            token = signer.sign({"id": tid, "ref": ref, "slot": slot["id"], "place": slot["place_id"]})
            conn.execute(
                "INSERT INTO tickets(id,booking_ref,slot_id,place_id,status,face_paise,token_hash,issued_at) "
                "VALUES(?,?,?,?,?,?,?,?)",
                (tid, ref, slot["id"], slot["place_id"], "issued", leg_face, token_hash(token), created_at),
            )
            issued.append(
                {
                    "id": tid,
                    "bookingRef": ref,
                    "slotId": slot["id"],
                    "placeId": slot["place_id"],
                    "startsAt": slot["starts_at"],
                    "endsAt": slot["ends_at"],
                    "status": "issued",
                    "facePaise": leg_face,
                    "qrToken": token,
                }
            )
            events.append({"type": "refresh", "placeId": slot["place_id"], "at": created_at})
        metrics.booking()
        result = {
            "ref": ref,
            "product": product,
            "totalPaise": total,
            "status": "confirmed",
            "replayed": False,
            "tickets": issued,
        }

    cache.invalidate("places")
    for day in {s["day"] for s in slots}:
        cache.invalidate(f"slots:{day}")
    return result


def _pairs(conn, day: str) -> list[dict]:
    from .places import pass_pairs

    return pass_pairs(conn, day)


def wallet(store, visitor_id: str, signer) -> dict:
    with store.read() as conn:
        now = clock.demo_now(conn)
        policy_rules = policy.rules(conn)
        rows = conn.execute("SELECT * FROM bookings WHERE visitor_id=? ORDER BY rowid DESC", (visitor_id,)).fetchall()
        result = []
        for booking in rows:
            tickets = conn.execute(
                "SELECT t.*, s.day, s.starts_at, s.ends_at, f.rating AS crowd_rating "
                "FROM tickets t "
                "JOIN slots s ON s.id=t.slot_id "
                "LEFT JOIN crowd_feedback f ON f.ticket_id=t.id "
                "WHERE t.booking_ref=? ORDER BY t.rowid",
                (booking["ref"],),
            ).fetchall()
            views = [_ticket_view(t, t, signer, True, now=now, policy_rules=policy_rules) for t in tickets]
            result.append(
                {
                    "ref": booking["ref"],
                    "product": booking["product"],
                    "totalPaise": booking["total_paise"],
                    "status": policy.effective_booking_status(booking["status"], views),
                    "createdAt": booking["created_at"],
                    "tickets": views,
                }
            )
    return {"bookings": result}
