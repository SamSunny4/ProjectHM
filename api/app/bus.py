"""In-process refresh bus plus an optional async NATS JetStream publisher and consumer (CDC)."""

from __future__ import annotations

import asyncio
import json
import logging
import threading

log = logging.getLogger("roamio.cdc")


class EventBus:
    """SSE fan-out plus optional async NATS JetStream CDC publisher and consumer."""

    def __init__(self, nats_url: str = "", subject: str = "roamiq.occupancy") -> None:
        self._subscribers: dict[asyncio.Queue, asyncio.AbstractEventLoop | None] = {}
        self._lock = threading.Lock()
        self.nats_url = nats_url
        self.subject = subject
        self.published = 0
        self.consumed = 0
        self.mode = "memory-only"
        self._nc = None
        self._jetstream = None
        self._subscription = None

    @property
    def is_connected(self) -> bool:
        return self._jetstream is not None

    async def connect(self, client_factory=None) -> bool:
        """Connect asynchronously to NATS JetStream when configured."""
        if not self.nats_url or self._jetstream is not None:
            return self._jetstream is not None
        try:
            if client_factory is None:
                from nats import connect as nats_connect  # type: ignore

                nc = await nats_connect(self.nats_url, connect_timeout=1, max_reconnect_attempts=1)
            else:
                nc = await client_factory(self.nats_url)
            js = nc.jetstream()
            try:
                await js.add_stream(name="ROAMIQ", subjects=[self.subject])
            except Exception as stream_exc:
                log.debug(json.dumps({"event": "stream_exists_or_unavailable", "reason": type(stream_exc).__name__}))
            self._nc = nc
            self._jetstream = js
            self.mode = "nats-jetstream"
            log.info(json.dumps({"event": "nats_connected", "subject": self.subject}))
            return True
        except Exception as exc:  # broker is optional; polling is the fallback
            self._nc = None
            self._jetstream = None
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
            return False

    async def start_consumer(self) -> bool:
        """Subscribe to JetStream subject and forward public refresh signals to SSE."""
        if self._jetstream is None or self._subscription is not None:
            return self._subscription is not None

        async def _on_message(msg) -> None:
            try:
                raw = msg.data.decode("utf-8") if isinstance(msg.data, (bytes, bytearray)) else str(msg.data)
                data = json.loads(raw)
                self.consumed += 1
                self.publish(
                    {
                        "type": "refresh",
                        "placeId": data.get("placeId"),
                        "source": data.get("source"),
                        "via": "jetstream",
                        "at": data.get("committedAt"),
                    }
                )
                if hasattr(msg, "ack"):
                    await msg.ack()
            except Exception as exc:
                log.warning(json.dumps({"event": "nats_consume_error", "reason": type(exc).__name__}))

        try:
            self._subscription = await self._jetstream.subscribe(
                self.subject,
                durable="roamiq_sse",
                cb=_on_message,
            )
            return True
        except Exception as exc:
            log.warning(json.dumps({"event": "nats_subscribe_failed", "reason": type(exc).__name__}))
            return False

    async def close(self) -> None:
        sub, nc = self._subscription, self._nc
        self._subscription = None
        self._jetstream = None
        self._nc = None
        self.mode = "memory-only"
        if sub is not None and hasattr(sub, "unsubscribe"):
            try:
                await sub.unsubscribe()
            except Exception as exc:
                log.debug(json.dumps({"event": "nats_unsubscribe_ignored", "reason": type(exc).__name__}))
        if nc is not None and hasattr(nc, "close"):
            try:
                await nc.close()
            except Exception as exc:
                log.debug(json.dumps({"event": "nats_close_ignored", "reason": type(exc).__name__}))

    def subscribe(self) -> tuple[asyncio.Queue, str]:
        q: asyncio.Queue = asyncio.Queue()
        try:
            loop: asyncio.AbstractEventLoop | None = asyncio.get_running_loop()
        except RuntimeError:
            loop = None
        with self._lock:
            self._subscribers[q] = loop
        return q, self.subject

    def unsubscribe(self, q: asyncio.Queue) -> None:
        with self._lock:
            self._subscribers.pop(q, None)

    def publish(self, event: dict) -> None:
        """Deliver a refresh signal to local SSE subscribers (no personal data)."""
        payload = json.dumps(event, separators=(",", ":"), ensure_ascii=False)
        with self._lock:
            subscribers = list(self._subscribers.items())
        for q, loop in subscribers:
            try:
                if loop is not None and loop.is_running():
                    try:
                        running = asyncio.get_running_loop()
                    except RuntimeError:
                        running = None
                    if running is loop:
                        q.put_nowait(payload)
                    else:
                        loop.call_soon_threadsafe(q.put_nowait, payload)
                else:
                    q.put_nowait(payload)
            except Exception as sub_exc:
                log.debug(json.dumps({"event": "sse_subscriber_dropped", "reason": type(sub_exc).__name__}))

    async def publish_cdc_async(self, row: dict) -> bool:
        """Publish a committed scan change-log row to JetStream. Returns True on ack."""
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
            await self._jetstream.publish(self.subject, payload.encode("utf-8"))
            self.published += 1
            return True
        except Exception as exc:  # committed data is never lost if the broker is down
            self._jetstream = None
            self._subscription = None
            self.mode = "memory-only"
            log.warning(json.dumps({"event": "nats_publish_failed", "reason": type(exc).__name__}))
            return False

    async def publish_crowd_cdc_async(self, row: dict) -> bool:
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
            await self._jetstream.publish(self.subject, payload.encode("utf-8"))
            self.published += 1
            return True
        except Exception as exc:
            self._jetstream = None
            self._subscription = None
            self.mode = "memory-only"
            log.warning(json.dumps({"event": "nats_publish_failed", "reason": type(exc).__name__}))
            return False

    def status(self) -> dict:
        return {
            "mode": self.mode,
            "configured": bool(self.nats_url),
            "published": self.published,
            "consumed": self.consumed,
            "subject": self.subject,
        }
