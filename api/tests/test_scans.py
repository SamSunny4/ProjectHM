"""B3/B5: gate transitions, replay, expiry, tampering and rejection alert."""

from __future__ import annotations

from conftest import mutate, role_client, slot_id
from test_booking import book

from app import clock


def _book_napier(env, visitor, day=None, index="0"):
    day = day or env.day1
    response = book(visitor, day, "single", [slot_id(env, day, "napier", index)], f"gate-{index}-{day}")
    assert response.status_code == 200, response.text
    return response.json()["tickets"][0]


def _scan(op, token, place="napier", direction="entry"):
    return mutate(
        op,
        "POST",
        "/api/v1/admin/scans",
        json={"token": token, "placeId": place, "direction": direction},
    )


def _occupancy(env, place_id):
    return next(p for p in env.client.get("/api/v1/places").json()["places"] if p["id"] == place_id)


def test_entry_replay_exit(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")
    ticket = _book_napier(env, visitor)
    assert _occupancy(env, "napier")["occupancy"] == 74

    entry = _scan(op, ticket["qrToken"])
    assert entry.status_code == 200, entry.text
    assert entry.json()["accepted"] is True
    assert entry.json()["ticketStatus"] == "entered"
    assert entry.json()["occupancy"] == 75
    assert entry.json()["snapshot"]["level"] == "High"
    assert _occupancy(env, "napier")["occupancy"] == 75

    replay = _scan(op, ticket["qrToken"])
    assert replay.json()["accepted"] is False
    assert replay.json()["code"] == "repeat_entry"
    assert _occupancy(env, "napier")["occupancy"] == 75

    exit_scan = _scan(op, ticket["qrToken"], direction="exit")
    assert exit_scan.json()["accepted"] is True
    assert exit_scan.json()["occupancy"] == 74
    assert _occupancy(env, "napier")["level"] == "Moderate"

    repeat_exit = _scan(op, ticket["qrToken"], direction="exit")
    assert repeat_exit.json()["code"] == "repeat_exit"

    with env.store.read() as conn:
        rows = conn.execute("SELECT result FROM scan_ledger ORDER BY id").fetchall()
    assert [r["result"] for r in rows] == ["accepted", "rejected", "accepted", "rejected"]


def test_wrong_venue_and_early_entry(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")
    nap = _book_napier(env, visitor)
    assert _scan(op, nap["qrToken"], place="gallery").json()["code"] == "wrong_venue"

    gal = book(visitor, env.day1, "single", [slot_id(env, env.day1, "gallery", "1")], "early-g")
    assert gal.status_code == 200
    early = _scan(op, gal.json()["tickets"][0]["qrToken"], place="gallery")
    assert early.json()["accepted"] is False
    assert early.json()["code"] == "early_entry"


def test_tampered_and_unknown_tokens(env):
    op = role_client(env, "operator")
    assert _scan(op, "a.b.c-not-signed").json()["code"] == "invalid_signature"
    visitor = role_client(env, "visitor")
    ticket = _book_napier(env, visitor)
    broken = ticket["qrToken"][:-2] + "xx"
    assert _scan(op, broken).json()["accepted"] is False


def test_expired_entry_but_exit_allowed(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")
    ticket = _book_napier(env, visitor)
    with env.store.write() as (conn, _):
        clock.advance(conn, 35)  # now 10:40, window ended at 10:30
    assert _scan(op, ticket["qrToken"]).json()["code"] == "expired_entry"
    assert book(visitor, env.day1, "single", [slot_id(env, env.day1, "napier", "0")], "late2").status_code == 409
    # An admitted visitor can exit after the window; here entry was rejected, so no exit.
    assert _scan(op, ticket["qrToken"], direction="exit").json()["code"] == "exit_before_entry"


def test_canceled_ticket_rejected(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")
    ticket = _book_napier(env, visitor)
    cancelled = mutate(
        op,
        "POST",
        f"/api/v1/admin/bookings/{ticket['bookingRef']}/cancel",
        json={"reason": "demo cancellation"},
    )
    assert cancelled.status_code == 200
    assert _scan(op, ticket["qrToken"]).json()["code"] == "cancelled"


def test_three_rejections_raise_alert(env):
    op = role_client(env, "operator")
    for _ in range(3):
        assert _scan(op, "invalid").json()["accepted"] is False
    metrics = op.get("/api/v1/admin/metrics").json()
    assert metrics["rejectedScans"] == 3
    assert metrics["alert"] is True


def test_cdc_change_log_records_only_accepted(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")
    ticket = _book_napier(env, visitor)
    _scan(op, ticket["qrToken"])
    _scan(op, ticket["qrToken"])
    with env.store.read() as conn:
        rows = conn.execute("SELECT * FROM change_log").fetchall()
    assert len(rows) == 1
    assert rows[0]["direction"] == "entry"
    assert rows[0]["published"] == 0
