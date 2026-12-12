"""B2: pricing, idempotency, all-or-nothing passes and contention."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

from conftest import mutate, role_client, slot_id

from app import clock


def book(client, day, product, slots, key):
    return mutate(
        client,
        "POST",
        "/api/v1/bookings",
        json={"product": product, "slotIds": slots},
        headers={"Idempotency-Key": key},
    )


def test_single_booking_and_wallet(env):
    visitor = role_client(env, "visitor")
    sid = slot_id(env, env.day1, "napier", "0")
    r = book(visitor, env.day1, "single", [sid], "k1")
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["product"] == "single"
    assert data["totalPaise"] == 10000
    assert len(data["tickets"]) == 1
    ticket = data["tickets"][0]
    assert ticket["qrToken"].count(".") >= 1
    assert ticket["status"] == "issued"
    assert ticket["startsAt"] == f"{env.day1}T04:30:00Z"
    assert ticket["endsAt"] == f"{env.day1}T05:00:00Z"

    wallet = visitor.get("/api/v1/me/bookings").json()["bookings"]
    assert [b["ref"] for b in wallet] == [data["ref"]]
    assert wallet[0]["tickets"][0]["qrToken"] == ticket["qrToken"]


def test_pass_booking_pricing(env):
    visitor = role_client(env, "visitor")
    slots = [slot_id(env, env.day1, "napier", "0"), slot_id(env, env.day1, "gallery", "1")]
    r = book(visitor, env.day1, "pass", slots, "k-pass")
    assert r.status_code == 200, r.text
    assert r.json()["product"] == "pass"
    assert r.json()["totalPaise"] == 13000
    assert len(r.json()["tickets"]) == 2


def test_invalid_products_and_pairs(env):
    visitor = role_client(env, "visitor")
    nap = slot_id(env, env.day1, "napier", "0")
    gal = slot_id(env, env.day1, "gallery", "0")
    assert book(visitor, env.day1, "single", [nap, gal], "bad1").status_code == 422
    assert book(visitor, env.day1, "pass", [nap, nap], "bad2").status_code == 422
    assert book(visitor, env.day1, "pass", [nap, gal], "bad3").status_code == 422
    assert book(visitor, env.day1, "single", ["does-not-exist"], "bad4").status_code == 422


def test_idempotency(env):
    visitor = role_client(env, "visitor")
    sid = slot_id(env, env.day1, "gallery", "0")
    first = book(visitor, env.day1, "single", [sid], "same-key")
    second = book(visitor, env.day1, "single", [sid], "same-key")
    assert first.status_code == second.status_code == 200
    assert first.json()["ref"] == second.json()["ref"]
    assert second.json()["replayed"] is True
    assert first.json()["tickets"][0]["qrToken"] == second.json()["tickets"][0]["qrToken"]
    other = book(visitor, env.day1, "single", [slot_id(env, env.day1, "gallery", "1")], "same-key")
    assert other.status_code == 409
    wallet = visitor.get("/api/v1/me/bookings").json()["bookings"]
    assert len(wallet) == 1


def test_failed_second_leg_reserves_nothing(env):
    visitor = role_client(env, "visitor")
    nap = slot_id(env, env.day2, "napier", "2")  # full
    gal = slot_id(env, env.day2, "gallery", "3")  # one seat left
    r = book(visitor, env.day2, "pass", [nap, gal], "failed-pass")
    assert r.status_code == 409
    slots = env.client.get(f"/api/v1/slots?date={env.day2}").json()["slots"]
    assert next(s for s in slots if s["id"] == gal)["remaining"] == 1
    assert visitor.get("/api/v1/me/bookings").json()["bookings"] == []


def test_expired_slot_cannot_be_booked(env):
    visitor = role_client(env, "visitor")
    with env.store.write() as (conn, _):
        clock.advance(conn, 30)
    sid = slot_id(env, env.day1, "napier", "0")
    assert book(visitor, env.day1, "single", [sid], "late").status_code == 409


def test_concurrent_last_seat(env):
    sid = slot_id(env, env.day2, "gallery", "3")

    def attempt(index: int):
        client = role_client(env, "visitor")
        return book(client, env.day2, "single", [sid], f"contend-{index}").status_code

    with ThreadPoolExecutor(max_workers=4) as pool:
        statuses = list(pool.map(attempt, range(4)))
    assert statuses.count(200) == 1, statuses
    assert statuses.count(409) == 3, statuses
    slots = env.client.get(f"/api/v1/slots?date={env.day2}").json()["slots"]
    assert next(s for s in slots if s["id"] == sid)["remaining"] == 0
