"""SQLite storage: schema, deterministic writes and the CDC trigger."""

from __future__ import annotations

import sqlite3
import threading
import time
from collections.abc import Iterator
from contextlib import contextmanager

SCHEMA = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS places (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    lng         REAL NOT NULL,
    lat         REAL NOT NULL,
    capacity    INTEGER NOT NULL,
    baseline    INTEGER NOT NULL,
    bookable    INTEGER NOT NULL,
    price_paise INTEGER NOT NULL,
    wait_min    INTEGER NOT NULL DEFAULT 0,
    source_url  TEXT
);

CREATE TABLE IF NOT EXISTS slots (
    id           TEXT PRIMARY KEY,
    place_id     TEXT NOT NULL REFERENCES places(id),
    day          TEXT NOT NULL,
    starts_at    TEXT NOT NULL,
    ends_at      TEXT NOT NULL,
    start_min    INTEGER NOT NULL,
    capacity     INTEGER NOT NULL,
    wait_min     INTEGER NOT NULL,
    blocked      INTEGER NOT NULL DEFAULT 0,
    block_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_slots_day ON slots(day);

CREATE TABLE IF NOT EXISTS date_blocks (
    place_id   TEXT NOT NULL REFERENCES places(id),
    day        TEXT NOT NULL,
    blocked    INTEGER NOT NULL,
    reason     TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (place_id, day)
);

CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    display_name  TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'visitor',
    active        INTEGER NOT NULL DEFAULT 1,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    id         TEXT PRIMARY KEY,
    role       TEXT NOT NULL,
    visitor_id TEXT NOT NULL,
    csrf       TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bookings (
    ref              TEXT PRIMARY KEY,
    visitor_id       TEXT NOT NULL,
    product          TEXT NOT NULL,
    total_paise      INTEGER NOT NULL,
    status           TEXT NOT NULL,
    idempotency_key  TEXT NOT NULL,
    fingerprint      TEXT NOT NULL,
    created_at       TEXT NOT NULL,
    UNIQUE(visitor_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_bookings_visitor ON bookings(visitor_id);

CREATE TABLE IF NOT EXISTS tickets (
    id          TEXT PRIMARY KEY,
    booking_ref TEXT NOT NULL REFERENCES bookings(ref),
    slot_id     TEXT NOT NULL REFERENCES slots(id),
    place_id    TEXT NOT NULL REFERENCES places(id),
    status      TEXT NOT NULL,
    face_paise  INTEGER NOT NULL,
    token_hash  TEXT NOT NULL UNIQUE,
    issued_at   TEXT NOT NULL,
    entered_at  TEXT,
    exited_at   TEXT
);
CREATE INDEX IF NOT EXISTS idx_tickets_slot ON tickets(slot_id);
CREATE INDEX IF NOT EXISTS idx_tickets_booking ON tickets(booking_ref);

CREATE TABLE IF NOT EXISTS scan_ledger (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id  TEXT,
    place_id   TEXT NOT NULL,
    direction  TEXT NOT NULL,
    result     TEXT NOT NULL,
    reason     TEXT,
    actor      TEXT,
    latency_ms REAL NOT NULL,
    scanned_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    actor      TEXT NOT NULL,
    action     TEXT NOT NULL,
    target     TEXT NOT NULL,
    reason     TEXT,
    before_json TEXT,
    after_json  TEXT,
    at         TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS change_log (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    scan_id      INTEGER NOT NULL,
    place_id     TEXT NOT NULL,
    direction    TEXT NOT NULL,
    committed_at TEXT NOT NULL,
    published    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS attraction_sources (
    place_id       TEXT PRIMARY KEY,
    name           TEXT NOT NULL,
    location_type  TEXT NOT NULL,
    primary_source TEXT NOT NULL,
    capacity       INTEGER NOT NULL,
    baseline       INTEGER NOT NULL DEFAULT 0,
    low_threshold  INTEGER NOT NULL DEFAULT 40,
    high_threshold INTEGER NOT NULL DEFAULT 75,
    updated_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS synthetic_history (
 day TEXT, place_id TEXT, hour INTEGER, temperature_c REAL, rain_mm REAL,
 holiday TEXT, event_pct INTEGER, trend_pct INTEGER, occupancy_pct INTEGER,
 PRIMARY KEY(day,place_id,hour)
);
CREATE TABLE IF NOT EXISTS venue_events (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, place_id TEXT NOT NULL,
 day TEXT NOT NULL, start_min INTEGER NOT NULL, end_min INTEGER NOT NULL, boost INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS event_day ON venue_events(day,place_id);
CREATE TABLE IF NOT EXISTS crowd_observations (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    place_id          TEXT NOT NULL,
    count             INTEGER NOT NULL,
    capacity          INTEGER NOT NULL,
    occupancy_percent INTEGER NOT NULL,
    source            TEXT NOT NULL,
    confidence        REAL NOT NULL,
    estimated         INTEGER NOT NULL,
    observed_at       TEXT NOT NULL,
    details_json      TEXT
);
CREATE INDEX IF NOT EXISTS idx_crowd_place_source
    ON crowd_observations(place_id, source, observed_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS geofence_pings (
    session_hash TEXT NOT NULL,
    place_id     TEXT NOT NULL,
    inside       INTEGER NOT NULL,
    simulated    INTEGER NOT NULL DEFAULT 0,
    pinged_at    TEXT NOT NULL,
    expires_at   INTEGER,
    PRIMARY KEY (session_hash, place_id)
);

CREATE TABLE IF NOT EXISTS crowd_change_log (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    obs_id       INTEGER NOT NULL,
    place_id     TEXT NOT NULL,
    source       TEXT NOT NULL,
    committed_at TEXT NOT NULL,
    published    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS crowd_feedback (
    id                     INTEGER PRIMARY KEY AUTOINCREMENT,
    visitor_id             TEXT NOT NULL,
    username               TEXT,
    ticket_id              TEXT UNIQUE,
    place_id               TEXT NOT NULL,
    visit_day              TEXT NOT NULL,
    visit_hour             INTEGER NOT NULL,
    rating                 INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    reported_occupancy_pct INTEGER NOT NULL CHECK(reported_occupancy_pct BETWEEN 0 AND 100),
    sensor_occupancy_pct   INTEGER,
    comment                TEXT,
    created_at             TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crowd_feedback_place
    ON crowd_feedback(place_id, visit_day, visit_hour);

CREATE TRIGGER IF NOT EXISTS accepted_scan_cdc
AFTER INSERT ON scan_ledger
WHEN NEW.result = 'accepted'
BEGIN
    INSERT INTO change_log(scan_id, place_id, direction, committed_at, published)
    VALUES (NEW.id, NEW.place_id, NEW.direction, NEW.scanned_at, 0);
END;

CREATE TRIGGER IF NOT EXISTS crowd_observation_cdc
AFTER INSERT ON crowd_observations
BEGIN
    INSERT INTO crowd_change_log(obs_id, place_id, source, committed_at, published)
    VALUES (NEW.id, NEW.place_id, NEW.source, NEW.observed_at, 0);
END;
"""


class Store:
    """One serialized writer; readers use short-lived connections in WAL mode."""

    def __init__(self, db_path) -> None:
        self.db_path = str(db_path)
        self._lock = threading.RLock()
        self.bus = None
        self.metrics = None

    def initialise(self) -> None:
        conn = self.connect()
        try:
            conn.execute("PRAGMA journal_mode=WAL")
            conn.executescript(SCHEMA)
            # Additive migration for databases created before per-place wait times and calibrated thresholds.
            columns = {row["name"] for row in conn.execute("PRAGMA table_info(places)")}
            if "wait_min" not in columns:
                conn.execute("ALTER TABLE places ADD COLUMN wait_min INTEGER NOT NULL DEFAULT 0")
            src_cols = {row["name"] for row in conn.execute("PRAGMA table_info(attraction_sources)")}
            if "low_threshold" not in src_cols:
                conn.execute("ALTER TABLE attraction_sources ADD COLUMN low_threshold INTEGER NOT NULL DEFAULT 40")
            if "high_threshold" not in src_cols:
                conn.execute("ALTER TABLE attraction_sources ADD COLUMN high_threshold INTEGER NOT NULL DEFAULT 75")
            fb_cols = {row["name"] for row in conn.execute("PRAGMA table_info(crowd_feedback)")}
            if "sensor_occupancy_pct" not in fb_cols:
                conn.execute("ALTER TABLE crowd_feedback ADD COLUMN sensor_occupancy_pct INTEGER")
            gps_cols = {row["name"] for row in conn.execute("PRAGMA table_info(geofence_pings)")}
            if "expires_at" not in gps_cols:
                conn.execute("ALTER TABLE geofence_pings ADD COLUMN expires_at INTEGER")
            user_cols = {row["name"] for row in conn.execute("PRAGMA table_info(users)")}
            if "active" not in user_cols:
                conn.execute("ALTER TABLE users ADD COLUMN active INTEGER NOT NULL DEFAULT 1")
            conn.execute("DELETE FROM geofence_pings WHERE expires_at IS NULL OR expires_at <= ?", (int(time.time()),))
            conn.commit()
        finally:
            conn.close()

    def connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=30.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute("PRAGMA busy_timeout=30000")
        return conn

    @contextmanager
    def read(self) -> Iterator[sqlite3.Connection]:
        conn = self.connect()
        try:
            yield conn
        finally:
            conn.close()

    @contextmanager
    def write(self) -> Iterator[tuple[sqlite3.Connection, list]]:
        # events collects refresh signals emitted after a successful commit
        events: list = []
        with self._lock:
            conn = self.connect()
            try:
                conn.execute("BEGIN IMMEDIATE")
                yield conn, events
                conn.commit()
            except BaseException:
                conn.rollback()
                raise
            finally:
                conn.close()
        if events:
            if self.metrics is not None:
                self.metrics.event()
            if self.bus is not None:
                for event in events:
                    self.bus.publish(event)

    def scalar(self, sql: str, params: tuple = ()):
        with self.read() as conn:
            row = conn.execute(sql, params).fetchone()
        return row[0] if row is not None else None
