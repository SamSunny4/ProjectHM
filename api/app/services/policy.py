"""Booking rules use the same IST clock as inventory and entry validation."""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta
from typing import Annotated

from pydantic import BaseModel, Field

from ..config import IST


class BookingRules(BaseModel):
    model_config = {"extra": "forbid", "strict": True}
    maxDaysAhead: int = Field(ge=0, le=90)
    minNoticeMinutes: int = Field(ge=0, le=1440)
    salesPaused: bool
    passEnabled: bool
    closedWeekdays: list[Annotated[int, Field(ge=0, le=6)]] = Field(default_factory=list, max_length=7)
    revision: int = Field(ge=0)


class RuleChange(BookingRules):
    reason: str = Field(min_length=1, max_length=500)


def rules(conn) -> dict:
    row = conn.execute("SELECT value FROM meta WHERE key='booking_rules'").fetchone()
    if row:
        return {"closedWeekdays": [], **json.loads(row["value"])}
    return {
        "maxDaysAhead": 1,
        "minNoticeMinutes": 0,
        "salesPaused": False,
        "passEnabled": True,
        "revision": 0,
        "closedWeekdays": [],
    }


def restriction(policy, slot, now: datetime) -> str | None:
    if policy["salesPaused"]:
        return "sales_paused"
    today = now.astimezone(IST).date()
    visit = date.fromisoformat(slot["day"])
    if visit > today + timedelta(days=policy["maxDaysAhead"]):
        return "outside_window"
    if visit.weekday() in policy["closedWeekdays"]:
        return "weekly_closure"
    notice = policy["minNoticeMinutes"]
    if notice and now + timedelta(minutes=notice) > datetime.fromisoformat(slot["starts_at"].replace("Z", "+00:00")):
        return "notice_required"
    return None


MESSAGES = {
    "weekly_closure": "Bookings are closed on this weekday.",
    "sales_paused": "New bookings are temporarily paused.",
    "outside_window": "This date is outside the booking window.",
    "notice_required": "The booking cutoff has passed. Choose a later time.",
}
