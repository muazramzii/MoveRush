"""Boards are queries over accepted results. There is no stored rank that could drift."""

import uuid
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import CTE, Select, func, select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app.models import Challenge, Player, RunResult


@dataclass(frozen=True, slots=True)
class Board:
    """``challenge_id`` limits the board to one week; without it all weeks of a ruleset count."""

    division: str
    ruleset_version: int
    challenge_id: str | None = None
    country: str | None = None


@dataclass(frozen=True, slots=True)
class Entry:
    rank: int
    player_id: uuid.UUID
    display_name: str
    country: str | None
    coins: int
    cleared: int
    best_combo: int
    score: int
    accepted_at: datetime


def page(db: Session, board: Board, after_rank: int, limit: int) -> list[Entry]:
    ranked = _ranked(board)
    return _entries(
        db, select(ranked).where(ranked.c.rank > after_rank).order_by(ranked.c.rank).limit(limit)
    )


def standing(
    db: Session, board: Board, player_id: uuid.UUID, neighbours: int
) -> tuple[Entry | None, list[Entry]]:
    ranked = _ranked(board)
    mine = select(ranked.c.rank).where(ranked.c.player_id == player_id).scalar_subquery()
    nearby = _entries(
        db,
        select(ranked)
        .where(ranked.c.rank.between(mine - neighbours, mine + neighbours))
        .order_by(ranked.c.rank),
    )
    return next((entry for entry in nearby if entry.player_id == player_id), None), nearby


def best_run(db: Session, board: Board, player_id: uuid.UUID) -> uuid.UUID | None:
    """The player's best run on a weekly board, also when they chose not to be listed."""
    return db.scalar(
        select(RunResult.run_id)
        .where(
            RunResult.player_id == player_id,
            RunResult.challenge_id == board.challenge_id,
            RunResult.division == board.division,
            RunResult.status == "accepted",
            RunResult.coins > 0,
        )
        .order_by(RunResult.coins.desc(), RunResult.cleared.desc(), RunResult.accepted_at)
        .limit(1)
    )


def _ranked(board: Board) -> CTE:
    """A common table expression, so a query that reads it several times still ranks once."""
    query = (
        select(
            RunResult.player_id,
            Player.display_name,
            Player.country,
            RunResult.coins,
            RunResult.cleared,
            RunResult.best_combo,
            RunResult.score,
            RunResult.accepted_at,
        )
        .join(Player, Player.id == RunResult.player_id)
        .where(
            RunResult.status == "accepted",
            RunResult.coins > 0,
            RunResult.division == board.division,
            Player.on_leaderboard,
        )
        # One row per player: their single best run, never a sum of attempts.
        .ext(distinct_on(RunResult.player_id))
        .order_by(
            RunResult.player_id,
            RunResult.coins.desc(),
            RunResult.cleared.desc(),
            RunResult.accepted_at,
        )
    )
    if board.challenge_id is not None:
        query = query.where(RunResult.challenge_id == board.challenge_id)
    else:
        query = query.join(Challenge, Challenge.id == RunResult.challenge_id).where(
            Challenge.ruleset_version == board.ruleset_version
        )
    if board.country is not None:
        query = query.where(Player.country == board.country)

    best = query.subquery()
    order = (best.c.coins.desc(), best.c.cleared.desc(), best.c.accepted_at, best.c.player_id)
    return select(func.row_number().over(order_by=order).label("rank"), best).cte("ranked")


def _entries(db: Session, query: Select[tuple[object, ...]]) -> list[Entry]:
    return [Entry(**row) for row in db.execute(query).mappings()]
