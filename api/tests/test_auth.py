"""Authorization: unauthenticated and wrong-role access is denied."""

from __future__ import annotations

from conftest import mutate, role_client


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


def _login_response(env, password: str):
    from fastapi.testclient import TestClient

    c = TestClient(env.app)
    return c.post(
        "/api/v1/session",
        json={"role": "operator", "username": "operator", "password": password},
    )


def test_csrf_required_for_booking(env):
    visitor = role_client(env, "visitor")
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
