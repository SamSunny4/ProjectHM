"""Remaining B2/B5 checks: price tampering, concurrent scans, blocked pass, replay safety."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

from conftest import mutate, role_client, slot_id
from test_booking import book


def test_client_cannot_set_price(env):
    visitor = role_client(env, "visitor")
    response = mutate(
        visitor,
        "POST",
        "/api/v1/bookings",
        json={
            "product": "single",
            "slotIds": [slot_id(env, env.day1, "napier", "0")],
            "totalPaise": 1,
        },
        headers={"Idempotency-Key": "tamper-price"},
    )
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"
    assert visitor.get("/api/v1/me/bookings").json()["bookings"] == []


def test_concurrent_scans_single_winner(env):
    visitor = role_client(env, "visitor")
    order = book(visitor, env.day1, "single", [slot_id(env, env.day1, "napier", "0")], "scan-once")
    assert order.status_code == 200
    token = order.json()["tickets"][0]["qrToken"]

    def attempt(_):
        op = role_client(env, "operator")
        return mutate(
            op,
            "POST",
            "/api/v1/admin/scans",
            json={"token": token, "placeId": "napier", "direction": "entry"},
        ).json()

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(attempt, range(2)))
    assert sum(1 for r in results if r["accepted"] is True) == 1
    assert sum(1 for r in results if r.get("code") == "repeat_entry") == 1

    with env.store.read() as conn:
        accepted = conn.execute("SELECT COUNT(*) AS n FROM scan_ledger WHERE result='accepted'").fetchone()["n"]
    assert accepted == 1
    assert env.client.get("/api/v1/places").json()["places"][0]["occupancy"] == 75


def test_blocked_pair_preserves_ticket_and_reserves_no_new_seat(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")
    slots = [slot_id(env, env.day1, "napier", "0"), slot_id(env, env.day1, "gallery", "1")]
    existing = book(visitor, env.day1, "pass", slots, "existing-pass")
    assert existing.status_code == 200
    gallery_before = next(
        s for s in env.client.get(f"/api/v1/slots?date={env.day1}").json()["slots"] if s["id"] == slots[1]
    )["remaining"]

    assert (
        mutate(
            op,
            "PATCH",
            f"/api/v1/admin/slots/{slots[0]}",
            json={"blocked": True, "reason": "roof work"},
        ).status_code
        == 200
    )
    # The confirmed ticket from before the block still works.
    assert (
        mutate(
            op,
            "POST",
            "/api/v1/admin/scans",
            json={"token": existing.json()["tickets"][0]["qrToken"], "placeId": "napier", "direction": "entry"},
        ).json()["accepted"]
        is True
    )
    # A new order for the same (now blocked) pair fails and allocates nothing.
    denied = book(visitor, env.day1, "pass", slots, "new-pass-after-block")
    assert denied.status_code == 409
    assert denied.json()["code"] == "slot_blocked"
    gallery_after = next(
        s for s in env.client.get(f"/api/v1/slots?date={env.day1}").json()["slots"] if s["id"] == slots[1]
    )["remaining"]
    assert gallery_after == gallery_before
    assert len(visitor.get("/api/v1/me/bookings").json()["bookings"]) == 1


def test_notification_replay_does_not_change_occupancy(env):
    visitor = role_client(env, "visitor")
    op = role_client(env, "operator")
    ticket = book(visitor, env.day1, "single", [slot_id(env, env.day1, "napier", "0")], "replay-safe").json()[
        "tickets"
    ][0]
    before = env.client.get("/api/v1/places").json()["places"][0]["occupancy"]
    mutate(
        op,
        "POST",
        "/api/v1/admin/scans",
        json={"token": ticket["qrToken"], "placeId": "napier", "direction": "entry"},
    )
    after = env.client.get("/api/v1/places").json()["places"][0]["occupancy"]
    # Clients re-fetch a snapshot; duplicate refreshes never add to counts.
    for _ in range(3):
        env.app.state.bus.publish({"type": "refresh", "placeId": "napier"})
    assert env.client.get("/api/v1/places").json()["places"][0]["occupancy"] == after
    assert after == before + 1
