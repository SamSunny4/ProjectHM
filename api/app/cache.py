"""Small in-memory TTL cache used for public metadata only."""

from __future__ import annotations

import threading
import time
from collections.abc import Callable
from typing import Any


class MemoryCache:
    def __init__(self, ttl: float) -> None:
        self.ttl = ttl
        self._data: dict[str, tuple[float, Any]] = {}
        self._lock = threading.Lock()
        self.hits = 0
        self.misses = 0

    def get(self, key: str, producer: Callable[[], Any]) -> Any:
        with self._lock:
            item = self._data.get(key)
            if item is not None and item[0] > time.monotonic():
                self.hits += 1
                return item[1]
            self.misses += 1
        value = producer()
        with self._lock:
            self._data[key] = (time.monotonic() + self.ttl, value)
        return value

    def invalidate(self, prefix: str | None = None) -> None:
        with self._lock:
            if prefix is None:
                self._data.clear()
            else:
                for key in [k for k in self._data if k.startswith(prefix)]:
                    del self._data[key]

    def stats(self) -> dict:
        with self._lock:
            return {"hits": self.hits, "misses": self.misses, "entries": len(self._data)}
