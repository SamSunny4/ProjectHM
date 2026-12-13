from datetime import date, timedelta

from conftest import auth_visitor, mutate, role_client
from test_booking import book

URL = "/api/v1/admin/booking-settings"


def save(op, **updates):
    settings = op.get(URL).json()["rules"]
    return mutate(op, "PUT", URL, json={**settings, **updates, "reason": "Test changes"})


def test_horizon_and_existing_bookings(env):
    op = role_client(env, "operator")
    visitor = auth_visitor(env)
    assert visitor.get(URL).status_code == 403
    assert save(op, maxDaysAhead=91).status_code == 422
    assert save(op, maxDaysAhead=7).status_code == 200
    assert save(op, revision=0).status_code == 409
    day = (date.fromisoformat(env.day1) + timedelta(days=7)).isoformat()
    url = "/api/v1/slots?date=" + day
    slots = env.client.get(url).json()
    assert len(slots["slots"]) == 8
    ids = slots["passPairs"][0]["slotIds"]
    paid = book(visitor, day, "pass", ids, "paid")
    assert paid.status_code == 200
    assert save(op, maxDaysAhead=0).status_code == 200
    assert env.client.get(url).json()["passPairs"] == []
    assert book(visitor, day, "single", ids[:1], "late").json()["code"] == "outside_window"
    assert book(visitor, day, "pass", ids, "paid").json()["ref"] == paid.json()["ref"]
    assert day in op.get(URL).json()["inventoryDays"]
    assert save(op, maxDaysAhead=7).status_code == 200
    assert env.client.get(url).json()["slots"][0]["allocated"] == 1
    assert op.get("/api/v1/admin/audit?action=booking_rules").json()["count"] == 3


def test_booking_cutoff_pause_and_pass(env):
    op = role_client(env, "operator")
    visitor = auth_visitor(env)
    url = "/api/v1/slots?date=" + env.day1
    ids = env.client.get(url).json()["passPairs"][0]["slotIds"]
    assert save(op, minNoticeMinutes=30).status_code == 200
    assert env.client.get(url).json()["slots"][0]["status"] == "notice_required"
    assert book(visitor, env.day1, "single", ids[:1], "early").json()["code"] == "notice_required"
    assert save(op, minNoticeMinutes=0, passEnabled=False).status_code == 200
    assert not env.client.get(url).json()["passPairs"]
    assert book(visitor, env.day1, "pass", ids, "pass").json()["code"] == "pass_disabled"
    assert book(visitor, env.day1, "single", ids[:1], "single").status_code == 200
    assert save(op, salesPaused=True).status_code == 200
    assert env.client.get(url).json()["suggestion"] is None
    assert book(visitor, env.day1, "single", ids[:1], "paused").json()["code"] == "sales_paused"


def test_weekly_closure_and_inventory_rollover(env):
    from app import clock

    op = role_client(env, "operator")
    visitor = auth_visitor(env)
    weekday = date.fromisoformat(env.day1).weekday()
    assert save(op, closedWeekdays=[weekday]).status_code == 200
    day = env.client.get("/api/v1/slots").json()
    assert not day["passPairs"]
    assert book(visitor, env.day1, "single", [day["slots"][0]["id"]], "closed").json()["code"] == "weekly_closure"
    with env.store.write() as (conn, _):
        clock.advance(conn, 1440)
    next_day = (date.fromisoformat(env.day2) + timedelta(days=1)).isoformat()
    assert len(env.client.get("/api/v1/slots?date=" + next_day).json()["slots"]) == 8


def test_location_hours_and_invalidation_after_closing_and_missed_entry(env, monkeypatch):
    from app import clock

    op = role_client(env, "operator")
    visitor = auth_visitor(env)

    # Closing time must be later than opening time.
    bad = save(
        op,
        locationHours={
            "napier": {"openingTime": "18:00", "closingTime": "17:00"},
            "gallery": {"openingTime": "10:00", "closingTime": "17:00"},
            "palace": {"openingTime": "10:00", "closingTime": "17:00"},
        },
    )
    assert bad.status_code == 422

    # Extend Napier closing time to 21:00 -> evening slots created.
    # Shorten Gallery to 12:00 -> afternoon slots are outside_hours.
    updated = save(
        op,
        locationHours={
            "napier": {"openingTime": "10:00", "closingTime": "21:00"},
            "gallery": {"openingTime": "10:00", "closingTime": "12:00"},
            "palace": {"openingTime": "10:00", "closingTime": "18:00"},
        },
    )
    assert updated.status_code == 200, updated.text
    slots = env.client.get(f"/api/v1/slots?date={env.day1}").json()["slots"]
    napier_slots = [s for s in slots if s["placeId"] == "napier"]
    gallery_slots = [s for s in slots if s["placeId"] == "gallery"]
    assert any(s["id"] == f"napier-{env.day1}-7" and s["status"] == "open" for s in napier_slots)
    assert any(s["id"] == f"gallery-{env.day1}-2" and s["status"] == "outside_hours" for s in gallery_slots)
    assert book(visitor, env.day1, "single", [f"gallery-{env.day1}-2"], "gal-late").json()["code"] == "outside_hours"

    # Book a 10:00 slot at Napier (no entry) and a 10:00 slot at Gallery (entered), then advance past closing time.
    nap_order = book(visitor, env.day1, "single", [f"napier-{env.day1}-0"], "nap-noshow")
    gal_order = book(visitor, env.day1, "single", [f"gallery-{env.day1}-0"], "gal-entered")
    assert nap_order.status_code == 200
    assert gal_order.status_code == 200
    nap_tok = nap_order.json()["tickets"][0]["qrToken"]
    gal_tok = gal_order.json()["tickets"][0]["qrToken"]

    # Enter gallery before its window ends; do NOT enter napier.
    assert (
        mutate(
            op,
            "POST",
            "/api/v1/admin/scans",
            json={"token": gal_tok, "placeId": "gallery", "direction": "entry"},
        ).json()["accepted"]
        is True
    )

    # Advance to 12:05 IST (after gallery closing 12:00 and after napier slot 0 end 10:30).
    with env.store.write() as (conn, _):
        clock.advance(conn, 120)

    # Unentered Napier ticket is invalid in wallet & admin bookings, and rejected on scan.
    wallet = visitor.get("/api/v1/me/bookings").json()["bookings"]
    nap_wallet = next(b for b in wallet if b["ref"] == nap_order.json()["ref"])
    gal_wallet = next(b for b in wallet if b["ref"] == gal_order.json()["ref"])
    assert nap_wallet["status"] == "invalid"
    assert nap_wallet["tickets"][0]["status"] == "invalid"
    assert nap_wallet["tickets"][0]["qrToken"] is None
    assert gal_wallet["status"] == "confirmed"
    assert gal_wallet["tickets"][0]["status"] == "entered"

    invalid_search = op.get("/api/v1/admin/bookings?status=invalid").json()["bookings"]
    assert any(b["ref"] == nap_order.json()["ref"] for b in invalid_search)
    assert op.get(f"/api/v1/admin/bookings/{nap_order.json()['ref']}").json()["legs"][0]["qrStatus"] == "invalid"

    assert (
        mutate(
            op,
            "POST",
            "/api/v1/admin/scans",
            json={"token": nap_tok, "placeId": "napier", "direction": "entry"},
        ).json()["code"]
        == "expired_entry"
    )
    # Customer who already entered Gallery can still exit after closing time.
    assert (
        mutate(
            op,
            "POST",
            "/api/v1/admin/scans",
            json={"token": gal_tok, "placeId": "gallery", "direction": "exit"},
        ).json()["accepted"]
        is True
    )

    # Live clock mode returns current UTC time when ROAMIQ_SIMULATED_CLOCK is unset.
    monkeypatch.delenv("ROAMIQ_SIMULATED_CLOCK", raising=False)
    live_places = env.client.get("/api/v1/places").json()
    assert live_places["clockMode"] == "live"
