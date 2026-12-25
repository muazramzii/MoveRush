"""Sliding-window limits kept in memory.

Counts are per process. The service runs as a single worker; running several needs a shared store
first, otherwise every worker grants the full allowance.
"""

import threading
import time
from collections import OrderedDict, deque

from app.errors import ApiError

_WINDOW_SECONDS = 60.0
_MAX_KEYS = 10_000


class RateLimiter:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: OrderedDict[str, deque[float]] = OrderedDict()

    def check(self, key: str, limit: int) -> None:
        now = time.monotonic()
        with self._lock:
            hits = self._hits.setdefault(key, deque())
            self._hits.move_to_end(key)
            if len(self._hits) > _MAX_KEYS:
                # The key that was quiet the longest goes, so a blocked one cannot buy itself free
                # by keeping up its attempts.
                self._hits.popitem(last=False)
            while hits and hits[0] <= now - _WINDOW_SECONDS:
                hits.popleft()
            if len(hits) >= limit:
                retry = max(1, int(hits[0] + _WINDOW_SECONDS - now) + 1)
                raise ApiError(
                    429, "rate_limited", "Too many requests.", {"Retry-After": str(retry)}
                )
            hits.append(now)
