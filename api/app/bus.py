"""In-process refresh bus plus an optional NATS JetStream publisher (CDC)."""

from __future__ import annotations

import asyncio
import json
import logging
import threading

log = logging.getLogger("roamiq.cdc")


class EventBus:
    """SSE fan-out; NATS is used only by the trigger-based CDC publisher."""

    def __init__(self, nats_url: str = "", subject: str = "roamiq.occupancy") -> None:
        self._subscribers: set = set()
        self._lock = threading.Lock()
        self.nats_url = nats_url
        self.subject = subject
        self.published = 0
        self.mode = "memory-only"
        self._jetstream = None
        if nats_url:
            self._connect()

    def _connect(self) -> None:
        try:
            from nats import connect  # type: ignore

            nc = connect(self.nats_url, connect_timeout=1, max_reconnect_attempts=1)
            js = nc.jetstream()
            try:
                js.add_stream(name="ROAMIQ", subjects=[self.subject])
            except Exception as stream_exc:
                log.debug(json.dumps({"event": "stream_exists_or_unavailable", "reason": type(stream_exc).__name__}))
            self._jetstream = js
            self.mode = "nats-jetstream"
            log.info(json.dumps({"event": "nats_connected", "subject": self.subject}))
        except Exception as exc:  # broker is optional; polling is the fallback
            self.mode = "memory-only"
            log.warning(
                json.dumps(
                    {
                        "event": "nats_unavailable",
                        "reason": type(exc).__name__,
                        "fallback": "polling",
                    }
                )
            )

    def subscribe(self) -> tuple:
        q = asyncio.Queue()
        with self._lock:
            self._subscribers.add(q)
        return q, self.subject

    def unsubscribe(self, q) -> None:
        with self._lock:
            self._subscribers.discard(q)

    def publish(self, event: dict) -> None:
        """Deliver a refresh signal to local SSE subscribers (no personal data)."""
        payload = json.dumps(event, separators=(",", ":"), ensure_ascii=False)
        with self._lock:
            for q in list(self._subscribers):
                try:
                    q.put_nowait(payload)
                except Exception as sub_exc:
                    log.debug(json.dumps({"event": "sse_subscriber_dropped", "reason": type(sub_exc).__name__}))

    def publish_cdc(self, row: dict) -> bool:
        """Publish a committed change-log row to JetStream. Returns True on ack."""
        if self._jetstream is None:
            return False
        payload = json.dumps(
            {
                "type": "occupancy_changed",
                "scanId": row["id"],
                "placeId": row["place_id"],
                "direction": row["direction"],
                "committedAt": row["committed_at"],
            },
            separators=(",", ":"),
        )
        try:
            self._jetstream.publish(self.subject, payload.encode("utf-8"))
            self.published += 1
            return True
        except Exception as exc:  # committed data is never lost if the broker is down
            log.warning(json.dumps({"event": "nats_publish_failed", "reason": type(exc).__name__}))
            return False

    def publish_crowd_cdc(self, row: dict) -> bool:
        """Publish a committed crowd observation CDC row to JetStream."""
        if self._jetstream is None:
            return False
        payload = json.dumps(
            {
                "type": "crowd_observation_changed",
                "obsId": row["obs_id"],
                "placeId": row["place_id"],
                "source": row["source"],
                "committedAt": row["committed_at"],
            },
            separators=(",", ":"),
        )
        try:
            self._jetstream.publish(self.subject, payload.encode("utf-8"))
            self.published += 1
            return True
        except Exception as exc:
            log.warning(json.dumps({"event": "nats_publish_failed", "reason": type(exc).__name__}))
            return False

    def status(self) -> dict:
        return {"mode": self.mode, "published": self.published, "subject": self.subject}
