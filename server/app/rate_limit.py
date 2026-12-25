"""Sliding-window limits kept in memory.

Counts are per process. The service runs as a single worker; running several needs a shared store
first, otherwise every worker grants the full allowance.
"""

import threading
import time
from collections import deque

from app.errors import ApiError

_WINDOW_SECONDS = 60.0
_MAX_KEYS = 10_000


class RateLimiter:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = {}

    def check(self, key: str, limit: int) -> None:
        now = time.monotonic()
        with self._lock:
            if len(self._hits) >= _MAX_KEYS:
                self._prune(now)
            hits = self._hits.setdefault(key, deque())
            while hits and hits[0] <= now - _WINDOW_SECONDS:
                hits.popleft()
            if len(hits) >= limit:
                retry = max(1, int(hits[0] + _WINDOW_SECONDS - now) + 1)
                raise ApiError(
                    429, "rate_limited", "Too many requests.", {"Retry-After": str(retry)}
                )
            hits.append(now)

    def _prune(self, now: float) -> None:
        stale = [
            k for k, hits in self._hits.items() if not hits or hits[-1] <= now - _WINDOW_SECONDS
        ]
        for key in stale:
            del self._hits[key]
