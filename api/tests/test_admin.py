"""B3/B4: operator controls never revoke confirmed tickets."""

from __future__ import annotations

from conftest import mutate, role_client, slot_id
from test_booking import book
from test_scans import _book_napier, _scan


def test_block_preserves_ticket_and_rejects_stale_checkout(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")
    sid = slot_id(env, env.day1, "napier", "0")
    order = book(visitor, env.day1, "single", [sid], "before-block")
    assert order.status_code == 200
    token = order.json()["tickets"][0]["qrToken"]

    blocked = mutate(op, "PATCH", f"/api/v1/admin/slots/{sid}", json={"blocked": True, "reason": "maintenance"})
    assert blocked.status_code == 200, blocked.text
    assert blocked.json()["affectedBookings"] == 1

    slots = env.client.get(f"/api/v1/slots?date={env.day1}").json()["slots"]
    assert next(s for s in slots if s["id"] == sid)["status"] == "blocked"
    assert "maintenance" not in str(slots)

    stale = book(visitor, env.day1, "single", [sid], "after-block")
    assert stale.status_code == 409
    assert stale.json()["code"] == "slot_blocked"
    assert _scan(op, token).json()["accepted"] is True

    detail = op.get(f"/api/v1/admin/bookings/{order.json()['ref']}").json()
    assert detail["legs"][0]["qrStatus"] == "used"
    assert "qrToken" not in str(detail)
    assert "history" in detail


def test_day_block_independent_of_slot_block(env):
    op = role_client(env, "operator")
    sid = slot_id(env, env.day1, "gallery", "0")
    url = f"/api/v1/admin/places/gallery/days/{env.day1}"
    assert (
        mutate(op, "PATCH", f"/api/v1/admin/slots/{sid}", json={"blocked": True, "reason": "slot repair"}).status_code
        == 200
    )
    assert mutate(op, "PUT", url, json={"blocked": True, "reason": "festival"}).status_code == 200
    assert mutate(op, "PUT", url, json={"blocked": False, "reason": "reopen"}).status_code == 200

    slots = env.client.get(f"/api/v1/slots?date={env.day1}").json()["slots"]
    target = next(s for s in slots if s["id"] == sid)
    assert target["slotBlocked"] is True
    assert target["dayBlocked"] is False
    assert target["status"] == "blocked"


def test_capacity_guard(env):
    op = role_client(env, "operator")
    sid = slot_id(env, env.day2, "gallery", "3")  # 11 allocated
    low = mutate(op, "PATCH", f"/api/v1/admin/slots/{sid}", json={"capacity": 10, "reason": "mistake"})
    assert low.status_code == 422
    assert low.json()["code"] == "invalid_capacity"
    assert (
        mutate(op, "PATCH", f"/api/v1/admin/slots/{sid}", json={"capacity": -1, "reason": "mistake"}).status_code == 422
    )
    ok = mutate(
        op,
        "PATCH",
        f"/api/v1/admin/slots/{sid}",
        json={"capacity": 15, "reason": "bigger hall"},
    )
    assert ok.status_code == 200
    assert ok.json()["remaining"] == 4


def test_cancel_unused_and_reject_part_used(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")
    unused = book(visitor, env.day1, "single", [slot_id(env, env.day1, "gallery", "0")], "cancel-me")
    assert unused.status_code == 200
    ref = unused.json()["ref"]
    sid = slot_id(env, env.day1, "gallery", "0")
    before = env.client.get(f"/api/v1/slots?date={env.day1}").json()["slots"]
    remaining = next(s for s in before if s["id"] == sid)["remaining"]

    cancel = mutate(op, "POST", f"/api/v1/admin/bookings/{ref}/cancel", json={"reason": "visitor request"})
    assert cancel.status_code == 200
    assert cancel.json()["status"] == "cancelled"
    after = env.client.get(f"/api/v1/slots?date={env.day1}").json()["slots"]
    assert next(s for s in after if s["id"] == sid)["remaining"] == remaining + 1
    assert mutate(op, "POST", f"/api/v1/admin/bookings/{ref}/cancel", json={"reason": "again"}).status_code == 409
    assert _scan(op, unused.json()["tickets"][0]["qrToken"], place="gallery").json()["code"] == "cancelled"

    used_ticket = _book_napier(env, visitor)
    _scan(op, used_ticket["qrToken"])
    partial = mutate(
        op,
        "POST",
        f"/api/v1/admin/bookings/{used_ticket['bookingRef']}/cancel",
        json={"reason": "too late"},
    )
    assert partial.status_code == 409
    assert partial.json()["code"] == "booking_partly_used"
    detail = op.get(f"/api/v1/admin/bookings/{ref}").json()
    assert any(a["action"] == "booking_cancelled" for a in detail["history"])


def test_search_filters_and_metrics(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")
    first = book(visitor, env.day1, "single", [slot_id(env, env.day1, "napier", "0")], "find-1")
    book(visitor, env.day1, "single", [slot_id(env, env.day1, "gallery", "0")], "find-2")
    ref = first.json()["ref"]

    assert op.get(f"/api/v1/admin/bookings?ref={ref}").json()["count"] == 1
    assert op.get("/api/v1/admin/bookings?placeId=napier").json()["count"] >= 1
    assert op.get(f"/api/v1/admin/bookings?date={env.day1}").json()["count"] == 2
    assert op.get("/api/v1/admin/bookings?status=cancelled").json()["count"] == 0
    # 23 seeded single-seat bookings plus the two new ones.
    assert op.get("/api/v1/admin/bookings?status=confirmed").json()["count"] == 25

    metrics = op.get("/api/v1/admin/metrics").json()
    assert metrics["bookings"] == 25
    assert metrics["pausedSlots"] == 0
    assert metrics["cacheHits"] >= 0
    assert metrics["cdc"]["committed"] == 0
