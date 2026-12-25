from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query

from app import cursor
from app.clock import NowDep
from app.db import SessionDep
from app.deps import IdentityDep, limit_public_reads
from app.errors import ApiError
from app.models import Challenge
from app.routers.runs import Division
from app.schemas import View
from app.services import leaderboard
from app.services.challenges import current_challenge
from app.simulation.coin_sprint import RULESET_VERSION

router = APIRouter(prefix="/leaderboards", tags=["leaderboards"])


class BoardEntry(View):
    rank: int
    display_name: str
    country: str | None
    coins: int
    cleared: int
    best_combo: int
    score: int
    accepted_at: datetime


class BoardPage(View):
    challenge_id: str | None
    items: list[BoardEntry]
    next_cursor: str | None


class Standing(View):
    challenge_id: str | None
    me: BoardEntry | None
    nearby: list[BoardEntry]


def select_board(
    db: SessionDep,
    now: NowDep,
    division: Division,
    scope: Literal["week", "all_time"] = "week",
    challenge_id: Annotated[str | None, Query(max_length=48)] = None,
    country: Annotated[str | None, Query(pattern=r"^[A-Z]{2}$")] = None,
) -> leaderboard.Board:
    if scope == "all_time":
        if challenge_id is not None:
            raise ApiError(400, "conflicting_filters", "All-time boards have no challenge.")
        return leaderboard.Board(division, RULESET_VERSION, None, country)
    if challenge_id is None:
        challenge_id = current_challenge(db, now)[0].id
    elif db.get(Challenge, challenge_id) is None:
        raise ApiError(404, "challenge_not_found", "This challenge does not exist.")
    return leaderboard.Board(division, RULESET_VERSION, challenge_id, country)


BoardDep = Annotated[leaderboard.Board, Depends(select_board)]


@router.get("", dependencies=[Depends(limit_public_reads)])
def read_board(
    board: BoardDep,
    db: SessionDep,
    page_marker: Annotated[str | None, Query(alias="cursor", max_length=200)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> BoardPage:
    after = int(cursor.decode(page_marker, int)[0]) if page_marker else 0
    entries = leaderboard.page(db, board, after, limit + 1)
    shown = entries[:limit]
    marker = cursor.encode(shown[-1].rank) if len(entries) > limit else None
    return BoardPage(
        challenge_id=board.challenge_id,
        items=[BoardEntry.model_validate(entry) for entry in shown],
        next_cursor=marker,
    )


@router.get("/me")
def read_standing(board: BoardDep, identity: IdentityDep, db: SessionDep) -> Standing:
    mine, nearby = leaderboard.standing(db, board, identity.player.id, neighbours=3)
    return Standing(
        challenge_id=board.challenge_id,
        me=BoardEntry.model_validate(mine) if mine else None,
        nearby=[BoardEntry.model_validate(entry) for entry in nearby],
    )
