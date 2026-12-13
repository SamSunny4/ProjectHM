"""Tests for user registration/login and post-sightseeing crowdness feedback ML retraining."""

from __future__ import annotations

from conftest import mutate, role_client, slot_id
from fastapi.testclient import TestClient
from test_booking import book
from test_scans import _scan

from app import auth
from app.services import forecast


def test_guest_blocked_until_register_and_login_persists_wallet(env):
    # Guest session cannot book until signed in or registered.
    guest = role_client(env, "visitor")
    sid = slot_id(env, env.day1, "napier", "0")
    denied = book(guest, env.day1, "single", [sid], "guest-denied")
    assert denied.status_code == 401
    assert denied.json()["code"] == "auth_required"
    assert guest.get("/api/v1/me/bookings").json()["bookings"] == []

    # Registering upgrades the visitor session and enables booking.
    reg = mutate(
        guest,
        "POST",
        "/api/v1/session/register",
        json={"username": "asha_nair", "password": "password123", "displayName": "Asha Nair"},
    )
    assert reg.status_code == 200, reg.text
    reg_body = reg.json()
    assert reg_body["role"] == "visitor"
    assert reg_body["authenticated"] is True
    assert reg_body["username"] == "asha_nair"
    assert reg_body["displayName"] == "Asha Nair"
    guest.csrf = reg_body["csrfToken"]

    booked = book(guest, env.day1, "single", [sid], "user-booked")
    assert booked.status_code == 200, booked.text
    ref = booked.json()["ref"]

    wallet = guest.get("/api/v1/me/bookings").json()["bookings"]
    assert [b["ref"] for b in wallet] == [ref]

    restored = guest.get("/api/v1/session").json()
    assert restored["authenticated"] is True
    assert restored["username"] == "asha_nair"

    # Duplicate username (case-insensitive) is rejected.
    other = TestClient(env.app)
    dup = other.post(
        "/api/v1/session/register",
        json={"username": "Asha_Nair", "password": "password123"},
    )
    assert dup.status_code == 409
    assert dup.json()["code"] == "username_taken"

    # Sign out, then sign back in with username and password to recover the wallet.
    assert mutate(guest, "DELETE", "/api/v1/session").status_code == 200
    assert guest.get("/api/v1/me/bookings").status_code == 401

    login = guest.post(
        "/api/v1/session/login",
        json={"username": "asha_nair", "password": "password123"},
    )
    assert login.status_code == 200, login.text
    assert login.json()["username"] == "asha_nair"
    assert [b["ref"] for b in guest.get("/api/v1/me/bookings").json()["bookings"]] == [ref]

    # Wrong password fails cleanly (and throttles after 5 failures).
    try:
        for _ in range(5):
            bad = other.post(
                "/api/v1/session/login",
                json={"username": "asha_nair", "password": "wrong-password"},
            )
            assert bad.status_code == 401
        throttled = other.post(
            "/api/v1/session/login",
            json={"username": "asha_nair", "password": "wrong-password"},
        )
        assert throttled.status_code == 429
    finally:
        with auth._attempts_lock:
            auth._attempts.clear()

    # Operator credentials also work through /session/login.
    op_client = TestClient(env.app)
    op_login = op_client.post(
        "/api/v1/session/login",
        json={"username": env.settings.operator_user, "password": env.settings.operator_password},
    )
    assert op_login.status_code == 200
    assert op_login.json()["role"] == "operator"


def test_post_sightseeing_crowd_rating_retrains_ml_model(env, monkeypatch):
    user = TestClient(env.app)
    reg = user.post(
        "/api/v1/session/register",
        json={"username": "kiran", "password": "password123", "displayName": "Kiran"},
    )
    assert reg.status_code == 200
    user.csrf = reg.json()["csrfToken"]

    sid = slot_id(env, env.day1, "napier", "0")
    order = book(user, env.day1, "single", [sid], "kiran-visit").json()
    ticket = order["tickets"][0]

    # Cannot rate an unvisited ("issued") ticket before sightseeing.
    too_early = mutate(
        user,
        "POST",
        "/api/v1/crowd/feedback",
        json={"placeId": "napier", "ticketId": ticket["id"], "rating": 2},
    )
    assert too_early.status_code == 409
    assert too_early.json()["code"] == "visit_not_completed"

    # Scan entry and exit at Napier Museum.
    op = role_client(env, "operator")
    assert _scan(op, ticket["qrToken"], "napier", "entry").json()["accepted"] is True
    assert _scan(op, ticket["qrToken"], "napier", "exit").json()["accepted"] is True

    status_before = user.get("/api/v1/crowd/feedback").json()
    assert [t["ticketId"] for t in status_before["pendingTickets"]] == [ticket["id"]]

    forecast_before = env.client.get(f"/api/v1/crowd/forecast?date={env.day1}&placeId=napier").json()
    assert forecast_before["model"]["feedbackSamples"] == 0
    assert forecast_before["model"]["trainedOn"] == "synthetic_historical_data"
    slot0_before = next(f for f in forecast_before["forecasts"] if f.get("slotId") == sid)["occupancyPercent"]

    fit = forecast.RandomForestRegressor.fit
    training_row = {}

    def capture_feedback_row(model, samples, targets, **kwargs):
        recent = forecast.FEATURES.index("recentOccupancy")
        training_row.update(recent=samples[-1][recent], target=targets[-1])
        return fit(model, samples, targets, **kwargs)

    monkeypatch.setattr(forecast.RandomForestRegressor, "fit", capture_feedback_row)

    # User rates actual crowdness after sightseeing as Very quiet (1 -> 15%).
    submitted = mutate(
        user,
        "POST",
        "/api/v1/crowd/feedback",
        json={
            "placeId": "napier",
            "ticketId": ticket["id"],
            "rating": 1,
            "comment": "Calm morning inside the gallery",
        },
    )
    assert submitted.status_code == 200, submitted.text
    sub_body = submitted.json()
    assert sub_body["feedback"]["reportedOccupancyPercent"] == 15
    assert sub_body["model"]["feedbackSamples"] == 1
    assert sub_body["model"]["trainingSamples"] == forecast_before["model"]["trainingSamples"] + 1
    assert sub_body["model"]["trainedOn"] == "synthetic_historical_data+visitor_feedback"
    assert training_row == {"recent": 74, "target": 15}

    # Duplicate rating for the same ticket is rejected.
    dup = mutate(
        user,
        "POST",
        "/api/v1/crowd/feedback",
        json={"placeId": "napier", "ticketId": ticket["id"], "rating": 3},
    )
    assert dup.status_code == 409
    assert dup.json()["code"] == "already_rated"

    status_after = user.get("/api/v1/crowd/feedback").json()
    assert status_after["pendingTickets"] == []
    assert len(status_after["myFeedback"]) == 1
    assert status_after["summary"]["napier"]["count"] == 1

    # Forecast for Napier's slot 0 reflects the retrained model, and thresholds raise because 74% felt quiet.
    forecast_after = env.client.get(f"/api/v1/crowd/forecast?date={env.day1}&placeId=napier").json()
    assert forecast_after["model"]["feedbackSamples"] == 1
    slot0_after = next(f for f in forecast_after["forecasts"] if f.get("slotId") == sid)["occupancyPercent"]
    assert slot0_after < slot0_before
    assert sub_body["thresholds"]["lowMaxPct"] > 40
    assert sub_body["thresholds"]["moderateMaxPct"] > 75


def test_crowd_rating_shifts_venue_level_threshold(env):
    # Napier starts at 74/100 (Moderate under default 40/75 thresholds).
    before = next(p for p in env.client.get("/api/v1/places").json()["places"] if p["id"] == "napier")
    assert before["level"] == "Moderate"
    assert before["thresholds"] == {"lowMaxPct": 40, "moderateMaxPct": 75}

    # A sightseer rates Napier 5 (Packed -> 95%) after visiting, lowering the High threshold below 74%.
    visitor = role_client(env, "visitor")
    res = mutate(
        visitor,
        "POST",
        "/api/v1/crowd/feedback",
        json={"placeId": "napier", "rating": 5},
    )
    assert res.status_code == 200, res.text
    thresholds = res.json()["thresholds"]
    assert thresholds["moderateMaxPct"] < 74
    assert thresholds["lowMaxPct"] < 40

    after = next(p for p in env.client.get("/api/v1/places").json()["places"] if p["id"] == "napier")
    assert after["thresholds"] == thresholds
    assert after["level"] == "High"

