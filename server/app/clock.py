"""Server time. Injected so expiry and week boundaries can be tested without waiting."""

from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import Depends, Request

BOARD_ZONE = ZoneInfo("Asia/Kuala_Lumpur")

Clock = Callable[[], datetime]


def system_clock() -> datetime:
    return datetime.now(UTC)


def get_now(request: Request) -> datetime:
    clock: Clock = request.app.state.clock
    return clock()


def week_bounds(moment: datetime) -> tuple[datetime, datetime]:
    """The ranked week around a moment: Monday 00:00 in Kuala Lumpur, returned in UTC."""
    local = moment.astimezone(BOARD_ZONE)
    monday = (local - timedelta(days=local.weekday())).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    return monday.astimezone(UTC), (monday + timedelta(days=7)).astimezone(UTC)


def day_start(moment: datetime) -> datetime:
    local = moment.astimezone(BOARD_ZONE)
    return local.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(UTC)


NowDep = Annotated[datetime, Depends(get_now)]
