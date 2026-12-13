"""Two clocks: wall time for freshness, live or simulated time for ticket windows."""

from __future__ import annotations

import os
from datetime import UTC, datetime, timedelta

from .config import IST

DEMO_START_TIME = (10, 5)  # 10:05 IST on day 1


def is_simulated() -> bool:
    return os.getenv("ROAMIQ_SIMULATED_CLOCK", "").lower() in {"1", "true", "on"}


def _stored_demo_now(conn) -> datetime:
    row = conn.execute("SELECT value FROM meta WHERE key='demo_now_utc'").fetchone()
    if row is None:
        raise RuntimeError("demo clock is not initialised; run the reset command")
    return datetime.fromisoformat(row["value"])


def demo_now(conn) -> datetime:
    if is_simulated():
        return _stored_demo_now(conn)
    return datetime.now(UTC)


def set_demo_now(conn, moment: datetime) -> None:
    conn.execute(
        "INSERT INTO meta(key, value) VALUES('demo_now_utc', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        (moment.astimezone(UTC).isoformat(),),
    )


def initial_demo_now(day1_ist_date) -> datetime:
    local = datetime.combine(
        day1_ist_date,
        datetime.min.time().replace(hour=DEMO_START_TIME[0], minute=DEMO_START_TIME[1]),
        tzinfo=IST,
    )
    return local.astimezone(UTC)


def advance(conn, minutes: int) -> datetime:
    current = _stored_demo_now(conn)
    updated = current + timedelta(minutes=minutes)
    if current.astimezone(IST).date() != updated.astimezone(IST).date():
        from .seed import ensure_inventory
        from .services.policy import rules

        today = updated.astimezone(IST).date()
        policy_rules = rules(conn)
        for offset in range(policy_rules["maxDaysAhead"] + 1):
            ensure_inventory(
                conn,
                (today + timedelta(days=offset)).isoformat(),
                policy_rules.get("locationHours"),
            )
    set_demo_now(conn, updated)
    return updated


def utc_iso(moment: datetime) -> str:
    return moment.astimezone(UTC).isoformat().replace("+00:00", "Z")


def wall_iso() -> str:
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")
