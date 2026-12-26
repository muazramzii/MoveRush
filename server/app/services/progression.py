"""Rewards for accepted runs, weekly missions and cosmetics."""

import uuid
from dataclasses import dataclass
from datetime import datetime
from math import isqrt

from sqlalchemy import func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.clock import day_start
from app.config import Settings
from app.errors import ApiError
from app.models import (
    Challenge,
    Cosmetic,
    EquippedItem,
    InventoryItem,
    Mission,
    MissionProgress,
    PlayerProgress,
    RunResult,
    Season,
    WalletEntry,
)

RUN_COINS_PER_WALLET_COIN = 10
SCORE_PER_XP = 100
# Rows a run has to clear before it counts as played, about 15 seconds.
ROWS_FOR_A_PLAYED_RUN = 5
XP_PER_LEVEL_STEP = 100


@dataclass(frozen=True, slots=True)
class MissionState:
    id: str
    season_id: str
    ends_at: datetime
    metric: str
    target: int
    progress: int
    reward_coins: int
    reward_cosmetic_id: str | None
    claimed: bool


def level_for(xp: int) -> int:
    """Level 2 at 100 experience, 3 at 400, 4 at 900: later levels take longer but never stop."""
    return 1 + isqrt(xp // XP_PER_LEVEL_STEP)


def wallet_balance(db: Session, player_id: uuid.UUID) -> int:
    total = select(func.coalesce(func.sum(WalletEntry.delta), 0)).where(
        WalletEntry.player_id == player_id
    )
    return int(db.scalar(total) or 0)


def grant_starters(db: Session, now: datetime, player_id: uuid.UUID) -> None:
    for cosmetic_id in db.scalars(select(Cosmetic.id).where(Cosmetic.starter)):
        _grant_item(db, now, player_id, cosmetic_id, "starter")


def reward_run(db: Session, settings: Settings, now: datetime, result: RunResult) -> None:
    """Called once, in the transaction that creates the result."""
    progress = _lock_progress(db, now, result.player_id)
    today = day_start(now)

    paid_today = db.scalar(
        select(func.coalesce(func.sum(WalletEntry.delta), 0)).where(
            WalletEntry.player_id == result.player_id,
            WalletEntry.reason == "run",
            WalletEntry.created_at >= today,
        )
    )
    # Counted in coins and not in runs, because a run may be over after one obstacle. Playing on
    # after that is fine and still ranks. It just stops paying, so nobody has to grind.
    left = settings.rewarded_coins_per_day - int(paid_today or 0)
    if left > 0:
        earned = min(result.coins // RUN_COINS_PER_WALLET_COIN, left)
        if earned > 0:
            _pay(db, now, result.player_id, "run", str(result.run_id), earned)
        progress.xp += result.score // SCORE_PER_XP
    progress.version += 1
    progress.updated_at = now

    played_today = db.scalar(
        select(func.count())
        .select_from(RunResult)
        .where(
            RunResult.player_id == result.player_id,
            RunResult.status == "accepted",
            RunResult.cleared >= ROWS_FOR_A_PLAYED_RUN,
            RunResult.accepted_at >= today,
            RunResult.challenge_id == result.challenge_id,
        )
    )
    is_played = result.cleared >= ROWS_FOR_A_PLAYED_RUN
    gains = {
        "runs": int(is_played),
        "coins": result.coins,
        "days": int(is_played and played_today == 1),
    }
    season_id = db.get_one(Challenge, result.challenge_id).season_id
    for mission in db.scalars(select(Mission).where(Mission.enabled)):
        gain = gains[mission.metric]
        if gain == 0:
            continue
        row = insert(MissionProgress).values(
            player_id=result.player_id,
            mission_id=mission.id,
            season_id=season_id,
            progress=min(gain, mission.target),
        )
        db.execute(
            row.on_conflict_do_update(
                index_elements=["player_id", "mission_id", "season_id"],
                set_={
                    "progress": func.least(MissionProgress.progress + gain, mission.target),
                },
            )
        )


def list_missions(db: Session, now: datetime, player_id: uuid.UUID) -> list[MissionState]:
    """This week's missions, plus finished ones from earlier weeks that still wait to be claimed."""
    rows = db.execute(
        select(Mission, Season, MissionProgress)
        .select_from(Mission)
        .join(Season, Season.starts_at <= now)
        .outerjoin(
            MissionProgress,
            (MissionProgress.mission_id == Mission.id)
            & (MissionProgress.season_id == Season.id)
            & (MissionProgress.player_id == player_id),
        )
        .where(
            or_(
                (Season.ends_at > now) & Mission.enabled,
                (MissionProgress.progress >= Mission.target) & MissionProgress.claimed_at.is_(None),
            )
        )
        .order_by(Season.starts_at.desc(), Mission.id)
    )
    return [_mission_state(mission, season, progress) for mission, season, progress in rows]


def claim_mission(
    db: Session, now: datetime, player_id: uuid.UUID, mission_id: str, season_id: str
) -> MissionState:
    """Pays once. Asking again returns the same state, so a lost response is safe to retry."""
    mission = db.get(Mission, mission_id)
    season = db.get(Season, season_id)
    if mission is None or season is None:
        raise ApiError(404, "mission_not_found", "This mission does not exist.")
    # Same order as reward_run: first the account, then the mission.
    account = _lock_progress(db, now, player_id)
    progress = db.get(MissionProgress, (player_id, mission_id, season_id), with_for_update=True)
    if progress is None or progress.progress < mission.target:
        raise ApiError(409, "mission_incomplete", "This mission is not finished yet.")
    if progress.claimed_at is None:
        progress.claimed_at = now
        source = f"{mission_id}:{season_id}"
        _pay(db, now, player_id, "mission", source, mission.reward_coins)
        if mission.reward_cosmetic_id is not None:
            _grant_item(db, now, player_id, mission.reward_cosmetic_id, f"mission:{source}")
        account.version += 1
        account.updated_at = now
    return _mission_state(mission, season, progress)


def equip(db: Session, player_id: uuid.UUID, slot: str, cosmetic_id: str | None) -> None:
    current = db.get(EquippedItem, (player_id, slot))
    if cosmetic_id is None:
        if current is not None:
            db.delete(current)
        return

    owned = db.scalar(
        select(Cosmetic)
        .join(InventoryItem, InventoryItem.cosmetic_id == Cosmetic.id)
        .where(
            InventoryItem.player_id == player_id,
            Cosmetic.id == cosmetic_id,
            Cosmetic.category == slot,
            Cosmetic.enabled,
        )
    )
    if owned is None:
        raise ApiError(409, "cosmetic_not_owned", "This item cannot be used in this slot.")
    row = insert(EquippedItem).values(player_id=player_id, slot=slot, cosmetic_id=cosmetic_id)
    db.execute(
        row.on_conflict_do_update(
            index_elements=["player_id", "slot"], set_={"cosmetic_id": cosmetic_id}
        )
    )


def _lock_progress(db: Session, now: datetime, player_id: uuid.UUID) -> PlayerProgress:
    db.execute(
        insert(PlayerProgress)
        .values(player_id=player_id, xp=0, version=0, updated_at=now)
        .on_conflict_do_nothing()
    )
    return db.get_one(PlayerProgress, player_id, with_for_update=True)


def _pay(
    db: Session, now: datetime, player_id: uuid.UUID, reason: str, source: str, delta: int
) -> None:
    db.add(
        WalletEntry(
            player_id=player_id,
            reason=reason,
            source_event_id=source,
            delta=delta,
            created_at=now,
        )
    )
    db.flush()


def _grant_item(
    db: Session, now: datetime, player_id: uuid.UUID, cosmetic_id: str, source: str
) -> None:
    db.execute(
        insert(InventoryItem)
        .values(player_id=player_id, cosmetic_id=cosmetic_id, source=source, granted_at=now)
        .on_conflict_do_nothing()
    )


def _mission_state(
    mission: Mission, season: Season, progress: MissionProgress | None
) -> MissionState:
    return MissionState(
        id=mission.id,
        season_id=season.id,
        ends_at=season.ends_at,
        metric=mission.metric,
        target=mission.target,
        progress=progress.progress if progress else 0,
        reward_coins=mission.reward_coins,
        reward_cosmetic_id=mission.reward_cosmetic_id,
        claimed=progress is not None and progress.claimed_at is not None,
    )
