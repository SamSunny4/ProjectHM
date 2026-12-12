"""Live smoke check against a running API: python -m scripts.smoke."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.config import Settings  # noqa: E402

BASE = "http://127.0.0.1:8000"


def main() -> None:
    with httpx.Client(base_url=BASE, timeout=10.0) as http:
        results = {}
        results["health"] = http.get("/health").json()
        places = http.get("/api/v1/places").json()
        results["occupancy"] = {p["id"]: p["occupancy"] for p in places["places"]}
        crowd = http.get("/api/v1/crowd").json()
        results["crowd"] = {r["placeId"]: {"count": r["count"], "source": r["source"]} for r in crowd["records"]}
        day1 = results["health"]["demoNow"][:10]
        slots = http.get("/api/v1/slots", params={"date": day1}).json()
        results["slots"] = len(slots["slots"])
        results["pairs"] = len(slots["passPairs"])
        forecast = http.get("/api/v1/crowd/forecast", params={"date": day1}).json()
        results["forecastModel"] = forecast["model"]["algorithm"]
        results["forecastCount"] = len(forecast["forecasts"])

        visitor = http.post("/api/v1/session", json={"role": "visitor"}).json()
        csrf = visitor["csrfToken"]
        headers = {"X-CSRF-Token": csrf, "Idempotency-Key": "smoke-1"}
        day = results["health"]["demoNow"][:10]
        booking = http.post(
            "/api/v1/bookings",
            json={"product": "single", "slotIds": [f"napier-{day}-0"]},
            headers=headers,
        )
        results["bookingStatus"] = booking.status_code
        if booking.status_code == 200:
            results["bookingRef"] = booking.json()["ref"]
            results["qrIssued"] = bool(booking.json()["tickets"][0]["qrToken"])

        operator = httpx.Client(base_url=BASE, timeout=10.0)
        login = operator.post(
            "/api/v1/session",
            json={
                "role": "operator",
                "username": Settings().operator_user,
                "password": Settings().operator_password,
            },
        )
        results["operatorLogin"] = login.status_code
        if login.status_code == 200:
            results["metrics"] = operator.get(
                "/api/v1/admin/metrics", headers={"X-CSRF-Token": login.json()["csrfToken"]}
            ).json()
        operator.close()
        print(json.dumps(results, indent=2, ensure_ascii=False, default=str))
        if results["bookingStatus"] != 200 or results["operatorLogin"] != 200:
            sys.exit(1)


if __name__ == "__main__":
    main()
