"""Authorization: unauthenticated and wrong-role access is denied."""

from __future__ import annotations

from conftest import auth_visitor, mutate, role_client
from fastapi.testclient import TestClient

from app.config import Settings


def test_protected_routes_deny_direct_calls(env):
    assert env.client.get("/api/v1/me/bookings").status_code == 401
    for path in (
        "/api/v1/admin/bookings",
        "/api/v1/admin/metrics",
    ):
        assert env.client.get(path).status_code == 401
    assert env.client.post("/api/v1/admin/scans", json={}).status_code == 401


def test_visitor_cannot_use_admin(env):
    client = role_client(env, "visitor")
    assert client.get("/api/v1/admin/bookings").status_code == 403
    assert client.get("/api/v1/admin/metrics").status_code == 403
    assert mutate(client, "POST", "/api/v1/admin/scans", json={}).status_code == 403
    assert mutate(client, "PATCH", "/api/v1/admin/slots/x", json={"reason": "x"}).status_code == 403


def test_operator_login_and_csrf(env):
    assert _login_response(env, "wrong").status_code == 401
    op = role_client(env, "operator")
    assert op.get("/api/v1/admin/metrics").status_code == 200
    # CSRF is enforced on writes even for operators.
    assert (
        op.post(
            "/api/v1/admin/scans",
            json={"token": "x", "placeId": "napier", "direction": "entry"},
        ).status_code
        == 403
    )
    assert op.get("/api/v1/me/bookings").status_code == 200


def test_operator_password_is_generated_and_kept_across_restart(env):
    assert (env.settings.state_dir / "operator.key").read_text() == env.settings.operator_password
    assert Settings().operator_password == env.settings.operator_password
    assert env.settings.operator_password != env.settings.signing_secret
    assert _login_response(env, "admin").status_code == 401


def test_https_session_cookie_is_secure(env):
    with TestClient(env.app, base_url="https://testserver") as client:
        started = client.post("/api/v1/session", json={"role": "visitor"})
        assert "; Secure" in started.headers["set-cookie"]
        assert client.get("/api/v1/session").status_code == 200
        signed_out = client.delete("/api/v1/session", headers={"X-CSRF-Token": started.json()["csrfToken"]})
        assert "; Secure" in signed_out.headers["set-cookie"]
        assert client.get("/api/v1/session").status_code == 401
    started = env.client.post("/api/v1/session", json={"role": "visitor"})
    assert "; Secure" not in started.headers["set-cookie"]


def _login_response(env, password: str):
    c = TestClient(env.app)
    return c.post(
        "/api/v1/session",
        json={"role": "operator", "username": env.settings.operator_user, "password": password},
    )


def test_guest_visitor_must_sign_in_to_book(env):
    body = {"product": "single", "slotIds": [f"napier-{env.day1}-0"]}
    assert env.client.post("/api/v1/bookings", json=body, headers={"Idempotency-Key": "anon"}).status_code == 401
    guest = role_client(env, "visitor")
    assert guest.get("/api/v1/session").json()["authenticated"] is False
    denied = mutate(guest, "POST", "/api/v1/bookings", json=body, headers={"Idempotency-Key": "guest-deny"})
    assert denied.status_code == 401
    assert denied.json()["code"] == "auth_required"


def test_csrf_required_for_booking(env):
    visitor = auth_visitor(env)
    body = {"product": "single", "slotIds": [f"napier-{env.day1}-0"]}
    assert visitor.post("/api/v1/bookings", json=body, headers={"Idempotency-Key": "no-csrf"}).status_code == 403
    ok = mutate(
        visitor,
        "POST",
        "/api/v1/bookings",
        json=body,
        headers={"Idempotency-Key": "with-csrf"},
    )
    assert ok.status_code == 200, ok.text


def test_get_session_restores_csrf(env):
    assert env.client.get("/api/v1/session").status_code == 401
    visitor = role_client(env, "visitor")
    restored = visitor.get("/api/v1/session").json()
    assert restored["role"] == "visitor"
    assert restored["csrfToken"] == visitor.csrf


def test_sign_out(env):
    visitor = role_client(env, "visitor")
    assert mutate(visitor, "DELETE", "/api/v1/session").status_code == 200
    assert visitor.get("/api/v1/me/bookings").status_code == 401


def test_staff_level_scanner_access_and_management(env):
    op = role_client(env, "operator")
    visitor = auth_visitor(env)

    # Visitors cannot manage staff.
    assert visitor.get("/api/v1/admin/staff").status_code == 403
    assert (
        mutate(
            visitor,
            "POST",
            "/api/v1/admin/staff",
            json={"username": "gate1", "password": "staffpass123"},
        ).status_code
        == 403
    )

    # Operator creates a scanner staff account.
    created = mutate(
        op,
        "POST",
        "/api/v1/admin/staff",
        json={"username": "gate_staff_1", "password": "staffpass123", "displayName": "Gate 1"},
    )
    assert created.status_code == 200, created.text
    staff_info = created.json()
    assert staff_info["username"] == "gate_staff_1"
    assert staff_info["role"] == "staff"
    assert staff_info["active"] is True
    assert "password_hash" not in str(staff_info)

    # Staff login rejects admin (operator) and visitor accounts; Admin login rejects staff accounts.
    assert (
        TestClient(env.app)
        .post(
            "/api/v1/session",
            json={"role": "staff", "username": env.settings.operator_user, "password": env.settings.operator_password},
        )
        .status_code
        == 403
    )
    assert (
        TestClient(env.app)
        .post(
            "/api/v1/session",
            json={"role": "operator", "username": "gate_staff_1", "password": "staffpass123"},
        )
        .status_code
        == 401
    )
    assert (
        TestClient(env.app)
        .post(
            "/api/v1/session/login",
            json={"username": "gate_staff_1", "password": "staffpass123"},
        )
        .status_code
        == 403
    )

    # Staff signs in to scanner role.
    staff_client = TestClient(env.app)
    login = staff_client.post(
        "/api/v1/session",
        json={"role": "staff", "username": "gate_staff_1", "password": "staffpass123"},
    )
    assert login.status_code == 200, login.text
    assert login.json()["role"] == "staff"
    staff_client.csrf = login.json()["csrfToken"]  # type: ignore[attr-defined]

    # Staff can view scanner metrics and validate QR scans, but cannot access admin-only routes.
    assert staff_client.get("/api/v1/admin/metrics").status_code == 200
    assert staff_client.get("/api/v1/admin/bookings").status_code == 403
    assert staff_client.get("/api/v1/admin/booking-settings").status_code == 403
    assert staff_client.get("/api/v1/admin/staff").status_code == 403
    assert (
        mutate(
            staff_client,
            "PATCH",
            f"/api/v1/admin/slots/napier-{env.day1}-0",
            json={"blocked": True, "reason": "nope"},
        ).status_code
        == 403
    )

    order = mutate(
        visitor,
        "POST",
        "/api/v1/bookings",
        json={"product": "single", "slotIds": [f"napier-{env.day1}-0"]},
        headers={"Idempotency-Key": "staff-scan-test"},
    )
    assert order.status_code == 200
    token = order.json()["tickets"][0]["qrToken"]
    scan_res = mutate(
        staff_client,
        "POST",
        "/api/v1/admin/scans",
        json={"token": token, "placeId": "napier", "direction": "entry"},
    )
    assert scan_res.status_code == 200
    assert scan_res.json()["accepted"] is True

    # Operator sees scan count on staff list, then disables staff -> session revoked immediately.
    listing = op.get("/api/v1/admin/staff").json()["staff"]
    assert listing[0]["scanCount"] == 1
    disabled = mutate(
        op,
        "PATCH",
        f"/api/v1/admin/staff/{staff_info['id']}",
        json={"active": False, "reason": "Shift ended"},
    )
    assert disabled.status_code == 200
    assert disabled.json()["active"] is False
    assert staff_client.get("/api/v1/admin/metrics").status_code == 401
    assert (
        TestClient(env.app)
        .post(
            "/api/v1/session",
            json={"role": "staff", "username": "gate_staff_1", "password": "staffpass123"},
        )
        .status_code
        == 403
    )
