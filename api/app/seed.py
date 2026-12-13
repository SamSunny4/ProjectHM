"""Deterministic demo seed: three places, 16 slots, known queues and tickets."""

from __future__ import annotations

import hashlib
from datetime import datetime, timedelta

from . import clock, walk
from .config import IST

PLACE_SEED = [
    # id, name, lng, lat, capacity, baseline, bookable, price_paise, wait_min, source_url
    (
        "napier",
        "Napier Museum",
        76.95515,
        8.50893,
        100,
        74,
        1,
        10000,
        15,
        "https://www.napiermuseum.org/history",
    ),
    (
        "gallery",
        "Sree Chithra Art Gallery",
        76.95513,
        8.51105,
        100,
        18,
        1,
        6000,
        5,
        "https://museumandzoo.kerala.gov.in/eng/index.php/institution/thiruvananthapuram/sree-chithra-art-gallery",
    ),
    (
        "palace",
        "Kanakakkunnu Palace grounds",
        76.95810,
        8.51068,
        100,
        81,
        0,
        0,
        25,
        "https://www.keralatourism.org/kerala-article/2022/kanakakunnu-palace/1151",
    ),
]

ATTRACTION_SOURCE_SEED = [
    # place_id, name, location_type, primary_source, capacity, baseline
    ("napier", "Napier Museum", "museum", "qr_scan", 100, 74),
    ("gallery", "Sree Chithra Art Gallery", "museum", "qr_scan", 100, 18),
    ("zoo", "Thiruvananthapuram Zoo & Gardens", "garden", "computer_vision", 100, 52),
    ("palace", "Kanakakkunnu Palace grounds", "open_space", "geofencing", 100, 81),
]

CLEAR_TABLES = (
    "DELETE FROM crowd_feedback",
    "DELETE FROM crowd_change_log",
    "DELETE FROM geofence_pings",
    "DELETE FROM crowd_observations",
    "DELETE FROM attraction_sources",
    "DELETE FROM change_log",
    "DELETE FROM scan_ledger",
    "DELETE FROM audit_log",
    "DELETE FROM tickets",
    "DELETE FROM bookings",
    "DELETE FROM sessions",
    "DELETE FROM users",
    "DELETE FROM date_blocks",
    "DELETE FROM slots",
    "DELETE FROM places",
    "DELETE FROM meta",
)

WINDOWS = [(600, "0"), (690, "1"), (780, "2"), (870, "3")]  # IST minutes, fixture slot index
WAITS = {"napier": [15, 25, 5, 10], "gallery": [5, 10, 15, 5]}

# day 2 pre-reservations: sold-out Napier 13:00 and 11/12 at gallery 14:30.
# One person per order, hence one booking reference per seeded ticket.
SEEDED_ALLOCATIONS = {("napier", 780): 12, ("gallery", 870): 11}


def stable_id(kind: str, *parts: object) -> str:
    digest = hashlib.sha256("|".join([kind, *(str(p) for p in parts)]).encode("utf-8")).hexdigest()
    return f"{kind}_{digest[:12]}"


def _slot_datetimes(day: str, start_min: int) -> tuple[str, str]:
    start_local = datetime.combine(
        datetime.strptime(day, "%Y-%m-%d").date(),
        datetime.min.time().replace(hour=start_min // 60, minute=start_min % 60),
        tzinfo=IST,
    )
    return clock.utc_iso(start_local), clock.utc_iso(start_local + timedelta(minutes=30))


def _place_windows(place_id: str, location_hours: dict | None = None) -> list[tuple[int, str, int]]:
    """Return (start_min, slot_label, wait_min) tuples for a bookable place."""
    from .services.policy import DEFAULT_CLOSING_TIME, DEFAULT_OPENING_TIME, parse_hhmm

    waits = WAITS[place_id]
    base = [(start_min, label, waits[idx]) for idx, (start_min, label) in enumerate(WINDOWS)]
    if not location_hours or place_id not in location_hours:
        return base
    hrs = location_hours[place_id]
    open_min = parse_hhmm(hrs.get("openingTime", DEFAULT_OPENING_TIME))
    close_min = parse_hhmm(hrs.get("closingTime", DEFAULT_CLOSING_TIME))
    if open_min == 600 and close_min == 1020:
        return base
    seen = {start_min for start_min, _, _ in base}
    extra: list[tuple[int, str, int]] = []
    for k in range(-6, 10):
        start_min = 600 + 90 * k
        if start_min in seen or start_min < 0 or start_min + 30 > 1440:
            continue
        if open_min <= start_min and start_min + 30 <= close_min:
            label = f"m{-k}" if k < 0 else str(k)
            extra.append((start_min, label, waits[k % len(waits)]))
    return sorted([*base, *extra], key=lambda item: item[0])


def ensure_inventory(conn, day: str, location_hours: dict | None = None) -> None:
    """Create missing windows without reopening or resizing existing inventory."""
    for place_id in ("napier", "gallery"):
        conn.execute(
            "INSERT OR IGNORE INTO date_blocks(place_id,day,blocked,reason,updated_at) VALUES(?,?,0,NULL,?)",
            (place_id, day, clock.wall_iso()),
        )
        for start_min, label, wait_min in _place_windows(place_id, location_hours):
            starts, ends = _slot_datetimes(day, start_min)
            conn.execute(
                "INSERT OR IGNORE INTO slots(id,place_id,day,starts_at,ends_at,start_min,capacity,wait_min,"
                "blocked,block_reason) VALUES(?,?,?,?,?,?,12,?,0,NULL)",
                (
                    f"{place_id}-{day}-{label}",
                    place_id,
                    day,
                    starts,
                    ends,
                    start_min,
                    wait_min,
                ),
            )


def ensure_current_window(store) -> None:
    """Ensure slots exist for the active live/simulated booking window."""
    from .services.policy import rules

    with store.write() as (conn, _events):
        policy_rules = rules(conn)
        today = clock.demo_now(conn).astimezone(IST).date()
        for offset in range(policy_rules["maxDaysAhead"] + 1):
            ensure_inventory(conn, (today + timedelta(days=offset)).isoformat(), policy_rules.get("locationHours"))


def ensure_attraction_sources(store) -> None:
    """Populate attraction_sources additively for databases created before hybrid crowd tracking."""
    with store.write() as (conn, _events):
        existing = conn.execute("SELECT COUNT(*) AS n FROM attraction_sources").fetchone()["n"]
        if existing == 0:
            now_wall = clock.wall_iso()
            conn.executemany(
                "INSERT INTO attraction_sources("
                "place_id,name,location_type,primary_source,capacity,baseline,updated_at) "
                "VALUES(?,?,?,?,?,?,?)",
                [(*row, now_wall) for row in ATTRACTION_SOURCE_SEED],
            )


def reset(settings, store, manifest: dict | None = None) -> dict:
    """Wipe and rebuild all demo state. Safe to call repeatedly."""
    from .services import forecast

    forecast.invalidate_model()
    settings.ensure_dirs()
    store.initialise()

    today_ist = datetime.now(IST).date()
    day1 = today_ist.isoformat()
    day2 = (today_ist + timedelta(days=1)).isoformat()

    with store.write() as (conn, _events):
        # Explicit statement list: no dynamic SQL, regardless of caller input.
        for statement in CLEAR_TABLES:
            conn.execute(statement)

        conn.executemany(
            "INSERT INTO places(id,name,lng,lat,capacity,baseline,bookable,price_paise,wait_min,source_url) "
            "VALUES(?,?,?,?,?,?,?,?,?,?)",
            PLACE_SEED,
        )
        now_wall = clock.wall_iso()
        conn.executemany(
            "INSERT INTO attraction_sources(place_id,name,location_type,primary_source,capacity,baseline,updated_at) "
            "VALUES(?,?,?,?,?,?,?)",
            [(*row, now_wall) for row in ATTRACTION_SOURCE_SEED],
        )

        for day in (day1, day2):
            ensure_inventory(conn, day)

        for (place_id, start_min), count in SEEDED_ALLOCATIONS.items():
            label = next(index for minute, index in WINDOWS if minute == start_min)
            slot_id = f"{place_id}-{day2}-{label}"
            face = 10000 if place_id == "napier" else 6000
            for n in range(count):
                ref = stable_id("SEED", place_id, day2, label, n)
                conn.execute(
                    "INSERT INTO bookings(ref,visitor_id,product,total_paise,status,idempotency_key,"
                    "fingerprint,created_at) VALUES(?,?,?,?,?,?,?,?)",
                    (
                        ref,
                        f"seed-visitor-{n}",
                        "single",
                        face,
                        "confirmed",
                        stable_id("IDEM", ref),
                        stable_id("FP", ref),
                        clock.wall_iso(),
                    ),
                )
                tid = stable_id("TKT", ref)
                conn.execute(
                    "INSERT INTO tickets(id,booking_ref,slot_id,place_id,status,face_paise,token_hash,"
                    "issued_at) VALUES(?,?,?,?,?,?,?,?)",
                    (
                        tid,
                        ref,
                        slot_id,
                        place_id,
                        "issued",
                        face,
                        stable_id("TOKEN", tid),
                        clock.wall_iso(),
                    ),
                )

        clock.set_demo_now(conn, clock.initial_demo_now(today_ist))
        for key, value in (("day1", day1), ("day2", day2)):
            conn.execute(
                "INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                (key, value),
            )

    public_manifest = walk.import_walk(settings, manifest)
    return {
        "day1": day1,
        "day2": day2,
        "demoNow": clock.utc_iso(clock.initial_demo_now(today_ist)),
        "manifestVersion": public_manifest["version"],
        "walkSource": "guide/content/walk.json" if settings.walk_source.exists() else "built-in fixture",
    }
