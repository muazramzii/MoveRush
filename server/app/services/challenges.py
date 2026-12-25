"""The weekly challenge, created by the first request of a week so no scheduler can miss it."""

import secrets
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.clock import BOARD_ZONE, week_bounds
from app.models import Challenge, Season
from app.simulation.coin_sprint import RULESET_VERSION

RULESET_ID = "coin_sprint"
WORLD_ID = "neo_city"


def current_challenge(db: Session, now: datetime) -> tuple[Challenge, Season]:
    starts_at, ends_at = week_bounds(now)
    query = (
        select(Challenge, Season)
        .join(Season, Season.id == Challenge.season_id)
        .where(
            Season.starts_at == starts_at,
            Challenge.ruleset_id == RULESET_ID,
            Challenge.ruleset_version == RULESET_VERSION,
        )
    )
    found = db.execute(query).one_or_none()
    if found is None:
        # Two first requests may arrive together. The second insert does nothing and both then read
        # the same seed.
        year, week, _ = starts_at.astimezone(BOARD_ZONE).isocalendar()
        season_id = f"{year}-W{week:02d}"
        db.execute(
            insert(Season)
            .values(id=season_id, starts_at=starts_at, ends_at=ends_at)
            .on_conflict_do_nothing()
        )
        db.execute(
            insert(Challenge)
            .values(
                id=f"{RULESET_ID}-{season_id}-r{RULESET_VERSION}".lower(),
                season_id=season_id,
                ruleset_id=RULESET_ID,
                ruleset_version=RULESET_VERSION,
                world_id=WORLD_ID,
                seed=secrets.randbits(32),
            )
            .on_conflict_do_nothing()
        )
        found = db.execute(query).one()
    return found[0], found[1]
