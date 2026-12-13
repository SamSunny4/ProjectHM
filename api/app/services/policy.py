"""Booking rules use the same IST clock as inventory and entry validation."""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta
from typing import Annotated

from pydantic import BaseModel, Field, model_validator

from ..config import IST

DEFAULT_OPENING_TIME = "10:00"
DEFAULT_CLOSING_TIME = "17:00"

DEFAULT_LOCATION_HOURS: dict[str, dict[str, str]] = {
    "napier": {"openingTime": DEFAULT_OPENING_TIME, "closingTime": DEFAULT_CLOSING_TIME},
    "gallery": {"openingTime": DEFAULT_OPENING_TIME, "closingTime": DEFAULT_CLOSING_TIME},
    "palace": {"openingTime": DEFAULT_OPENING_TIME, "closingTime": DEFAULT_CLOSING_TIME},
}


def parse_hhmm(value: str) -> int:
    hour, minute = value.split(":")
    return int(hour) * 60 + int(minute)


class LocationHours(BaseModel):
    model_config = {"extra": "forbid", "strict": True}
    openingTime: str = Field(pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    closingTime: str = Field(pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")

    @model_validator(mode="after")
    def _closing_after_opening(self) -> LocationHours:
        if parse_hhmm(self.closingTime) <= parse_hhmm(self.openingTime):
            raise ValueError("closingTime must be later than openingTime")
        return self


class BookingRules(BaseModel):
    model_config = {"extra": "forbid", "strict": True}
    maxDaysAhead: int = Field(ge=0, le=90)
    minNoticeMinutes: int = Field(ge=0, le=1440)
    salesPaused: bool
    passEnabled: bool
    closedWeekdays: list[Annotated[int, Field(ge=0, le=6)]] = Field(default_factory=list, max_length=7)
    locationHours: dict[str, LocationHours] | None = None
    revision: int = Field(ge=0)


class RuleChange(BookingRules):
    reason: str = Field(min_length=1, max_length=500)


def rules(conn) -> dict:
    row = conn.execute("SELECT value FROM meta WHERE key='booking_rules'").fetchone()
    data = json.loads(row["value"]) if row else {}
    saved_hours = data.get("locationHours") or {}
    merged_hours = {
        pid: {**DEFAULT_LOCATION_HOURS[pid], **(saved_hours.get(pid) or {})}
        for pid in DEFAULT_LOCATION_HOURS
    }
    for pid, hrs in saved_hours.items():
        if pid not in merged_hours and isinstance(hrs, dict):
            merged_hours[pid] = hrs
    return {
        "maxDaysAhead": 1,
        "minNoticeMinutes": 0,
        "salesPaused": False,
        "passEnabled": True,
        "revision": 0,
        "closedWeekdays": [],
        **data,
        "locationHours": merged_hours,
    }


def location_hours(policy: dict, place_id: str) -> tuple[str, str]:
    hrs = (policy.get("locationHours") or {}).get(place_id) or DEFAULT_LOCATION_HOURS.get(place_id) or {}
    return (
        hrs.get("openingTime", DEFAULT_OPENING_TIME),
        hrs.get("closingTime", DEFAULT_CLOSING_TIME),
    )


def day_bounds(day: str, opening_hhmm: str, closing_hhmm: str) -> tuple[datetime, datetime]:
    visit = date.fromisoformat(day)
    open_min = parse_hhmm(opening_hhmm)
    close_min = parse_hhmm(closing_hhmm)
    open_dt = datetime.combine(
        visit,
        datetime.min.time().replace(hour=open_min // 60, minute=open_min % 60),
        tzinfo=IST,
    )
    close_dt = datetime.combine(
        visit,
        datetime.min.time().replace(hour=close_min // 60, minute=close_min % 60),
        tzinfo=IST,
    )
    return open_dt, close_dt


def effective_ticket_status(
    raw_status: str,
    slot_day: str,
    slot_ends_at: str,
    place_id: str,
    policy_rules: dict,
    now: datetime,
) -> tuple[str, str | None]:
    """Mark un-entered tickets invalid once the entry window or venue closing time has passed."""
    if raw_status != "issued":
        return raw_status, None
    slot_end = datetime.fromisoformat(slot_ends_at.replace("Z", "+00:00"))
    _, close_dt = day_bounds(slot_day, *location_hours(policy_rules, place_id))
    if now > close_dt:
        return "invalid", "Closed after venue closing time"
    if now > slot_end:
        return "invalid", "Did not enter during entry window"
    return raw_status, None


def effective_booking_status(raw_status: str, legs: list[dict]) -> str:
    """A confirmed booking becomes invalid when every leg expired without entry."""
    if raw_status == "confirmed" and legs and all(leg.get("status") == "invalid" for leg in legs):
        return "invalid"
    return raw_status


def restriction(policy, slot, now: datetime) -> str | None:
    if policy["salesPaused"]:
        return "sales_paused"
    today = now.astimezone(IST).date()
    visit = date.fromisoformat(slot["day"])
    if visit > today + timedelta(days=policy["maxDaysAhead"]):
        return "outside_window"
    if visit.weekday() in policy["closedWeekdays"]:
        return "weekly_closure"
    open_str, close_str = location_hours(policy, slot["place_id"])
    open_dt, close_dt = day_bounds(slot["day"], open_str, close_str)
    slot_start = datetime.fromisoformat(slot["starts_at"].replace("Z", "+00:00"))
    slot_end = datetime.fromisoformat(slot["ends_at"].replace("Z", "+00:00"))
    if slot_start < open_dt or slot_end > close_dt or now > close_dt:
        return "outside_hours"
    notice = policy["minNoticeMinutes"]
    if notice and now + timedelta(minutes=notice) > slot_start:
        return "notice_required"
    return None


MESSAGES = {
    "weekly_closure": "Bookings are closed on this weekday.",
    "sales_paused": "New bookings are temporarily paused.",
    "outside_window": "This date is outside the booking window.",
    "outside_hours": "This time is outside the venue's opening and closing hours.",
    "notice_required": "The booking cutoff has passed. Choose a later time.",
}
