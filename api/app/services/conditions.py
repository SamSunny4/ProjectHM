"""Hourly Thiruvananthapuram forecast. Never wait for HTTP on a booking request."""

import math
import os
import threading
import time

import httpx

_lock = threading.Lock()
_next = 0.0
_hours = {}


def _download():
    global _hours, _next
    try:
        response = httpx.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": 8.51,
                "longitude": 76.956,
                "timezone": "Asia/Kolkata",
                "hourly": "temperature_2m,precipitation",
                "forecast_days": 7,
            },
            timeout=4,
        )
        response.raise_for_status()
        h = response.json()["hourly"]
        data = {
            t: (temp, rain)
            for t, temp, rain in zip(h["time"], h["temperature_2m"], h["precipitation"], strict=True)
            if temp is not None and rain is not None and math.isfinite(temp) and math.isfinite(rain)
        }
        if not data:
            raise ValueError("No hourly data")
        with _lock:
            _hours = data
            _next = time.monotonic() + 1800
    except (httpx.HTTPError, ValueError, TypeError, KeyError):
        with _lock:
            _hours = {}
            _next = time.monotonic() + 300


def weather(day, hour):
    global _next
    if os.getenv("ROAMIQ_WEATHER", "on") != "off":
        with _lock:
            if time.monotonic() >= _next:
                _next = float("inf")
                threading.Thread(target=_download, daemon=True).start()
            reading = _hours.get(f"{day}T{hour:02}:00")
        if reading:
            return (*reading, "Open-Meteo")
    return (30, 0, "Offline assumption")


# Fixed national dates plus selected Kerala government holidays for 2026.
def holiday(day):
    return {
        "01-26": "Republic Day",
        "08-15": "Independence Day",
        "10-02": "Gandhi Jayanti",
        "05-01": "May Day",
        "12-25": "Christmas",
    }.get(day[5:]) or {
        "2026-04-03": "Good Friday",
        "2026-04-15": "Vishu",
        "2026-08-25": "First Onam",
        "2026-08-26": "Thiruvonam",
        "2026-08-28": "Guru Jayanti",
        "2026-09-04": "Sreekrishna Jayanti",
        "2026-09-21": "Guru Samadhi",
    }.get(day, "")
