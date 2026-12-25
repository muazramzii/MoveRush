import pytest

from app import rate_limit
from app.errors import ApiError
from app.rate_limit import RateLimiter


def test_the_limit_names_a_waiting_time() -> None:
    limiter = RateLimiter()
    limiter.check("a", 1)
    with pytest.raises(ApiError) as refused:
        limiter.check("a", 1)
    assert refused.value.headers is not None
    assert 1 <= int(refused.value.headers["Retry-After"]) <= 61


def test_memory_stays_bounded_and_blocked_keys_stay_blocked(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(rate_limit, "_MAX_KEYS", 10)
    limiter = RateLimiter()
    limiter.check("blocked", 1)
    for number in range(50):
        limiter.check(f"visitor {number}", 1)
        with pytest.raises(ApiError):
            limiter.check("blocked", 1)
    assert len(limiter._hits) == 10
