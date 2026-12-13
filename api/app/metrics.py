"""Process-local counters, latency samples and the rejection alert rule."""

from __future__ import annotations

import json
import logging
import threading
import time
from collections import deque

log = logging.getLogger("roamio.metrics")


class Metrics:
    def __init__(self, window_seconds: int = 60, threshold: int = 3) -> None:
        self._lock = threading.Lock()
        self.window_seconds = window_seconds
        self.threshold = threshold
        self.requests = 0
        self.errors = 0  # errors counted on 4xx/5xx responses
        self.bookings_created = 0
        self.scans_accepted = 0
        self.scans_rejected = 0
        self._latencies: deque[float] = deque(maxlen=200)
        self._rejections: deque[float] = deque(maxlen=200)
        self.last_event_at: float | None = None
        self.alert_active = False

    def request(self) -> None:
        with self._lock:
            self.requests += 1

    def error(self) -> None:
        with self._lock:
            self.errors += 1

    def booking(self) -> None:
        with self._lock:
            self.bookings_created += 1

    def scan(self, accepted: bool, latency_ms: float, at: float | None = None) -> None:
        now = time.monotonic() if at is None else at
        with self._lock:
            self._latencies.append(latency_ms)
            if accepted:
                self.scans_accepted += 1
            else:
                self.scans_rejected += 1
                self._rejections.append(now)
            cutoff = now - self.window_seconds
            while self._rejections and self._rejections[0] < cutoff:
                self._rejections.popleft()
            was_active = self.alert_active
            self.alert_active = len(self._rejections) >= self.threshold
            if self.alert_active and not was_active:
                log.warning(
                    json.dumps(
                        {
                            "event": "rejection_alert",
                            "rejections": len(self._rejections),
                            "windowSeconds": self.window_seconds,
                        }
                    )
                )

    def event(self) -> None:
        with self._lock:
            self.last_event_at = time.monotonic()

    def snapshot(self, at: float | None = None) -> dict:
        now = time.monotonic() if at is None else at
        with self._lock:
            cutoff = now - self.window_seconds
            while self._rejections and self._rejections[0] < cutoff:
                self._rejections.popleft()
            self.alert_active = len(self._rejections) >= self.threshold
            recent = list(self._latencies)[-50:]
            avg = round(sum(recent) / len(recent), 2) if recent else 0.0
            return {
                "requests": self.requests,
                "errors": self.errors,
                "bookingsCreated": self.bookings_created,
                "scansAccepted": self.scans_accepted,
                "scansRejected": self.scans_rejected,
                "recentScanLatencyMsAvg": avg,
                "rejectionsLast60s": len(self._rejections),
                "rejectionAlert": self.alert_active,
                "feedAgeSeconds": (round(now - self.last_event_at, 2) if self.last_event_at is not None else None),
            }
