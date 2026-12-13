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
