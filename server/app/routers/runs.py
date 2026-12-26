import logging
import uuid
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import Field, SecretStr
from sqlalchemy import select, tuple_

from app import cursor
from app.clock import NowDep
from app.db import SessionDep
from app.deps import IdentityDep, LimiterDep, SettingsDep, limit_public_reads
from app.errors import ApiError
from app.models import Challenge, RunResult, RunSession, Season
from app.schemas import Payload, View
from app.services import leaderboard, runs
from app.services.challenges import current_challenge
from app.simulation.coin_sprint import (
    DURATION_MS,
    DURATION_TICKS,
    MAX_TRACE_ENTRIES,
    RULESET_VERSION,
    TICK_RATE,
    Command,
)

logger = logging.getLogger("moverush.runs")
router = APIRouter(tags=["runs"])

Division = Literal["motion", "motion_assisted", "keyboard"]
EventKind = Literal[
    "lane_left", "lane_right", "jump", "slide", "slide_end", "pace_start", "pace_stop"
]

_COMMANDS: dict[str, Command] = {
    "lane_left": Command.LEFT,
    "lane_right": Command.RIGHT,
    "jump": Command.JUMP,
    "slide": Command.SLIDE,
    "slide_end": Command.SLIDE_END,
    "pace_start": Command.PACE_START,
    "pace_stop": Command.PACE_STOP,
}


class ChallengeView(View):
    id: str
    season_id: str
    world_id: str
    ruleset_id: str
    ruleset_version: int
    seed: int
    duration_ms: int = DURATION_MS
    tick_rate: int = TICK_RATE
    starts_at: datetime
    ends_at: datetime


class RunRequest(Payload):
    division: Division
    ruleset_version: Annotated[int, Field(strict=True, ge=1)]
    client_build: Annotated[str, Field(pattern=r"^[0-9A-Za-z.+-]{1,32}$")]


class Ticket(View):
    run_id: uuid.UUID
    ticket: str
    division: Division
    issued_at: datetime
    expires_at: datetime
    challenge: ChallengeView


class RunEvent(Payload):
    seq: Annotated[int, Field(strict=True, ge=1, le=MAX_TRACE_ENTRIES)]
    tick: Annotated[int, Field(strict=True, ge=0, lt=DURATION_TICKS)]
    kind: EventKind


class RunSubmission(Payload):
    ticket: SecretStr = Field(max_length=200)
    ruleset_version: Annotated[int, Field(strict=True, ge=1)]
    events: Annotated[list[RunEvent], Field(max_length=MAX_TRACE_ENTRIES)]
    # Only compared, never trusted: a difference means the two implementations disagree.
    client_coins: Annotated[int, Field(strict=True, ge=0)] | None = None


class RunView(View):
    run_id: uuid.UUID
    challenge_id: str
    division: Division
    status: Literal["open", "expired", "accepted", "unranked", "rejected"]
    reason: str | None = None
    coins: int = 0
    cleared: int = 0
    hits: int = 0
    best_combo: int = 0
    distance_mm: int = 0
    score: int = 0
    accepted_at: datetime | None = None


class RunOutcome(RunView):
    rank: int | None
    personal_best: bool


class RunPage(View):
    items: list[RunView]
    next_cursor: str | None


@router.get("/challenges/current", dependencies=[Depends(limit_public_reads)])
def read_challenge(db: SessionDep, now: NowDep) -> ChallengeView:
    return _challenge_view(*current_challenge(db, now))


@router.post("/runs/start", status_code=201)
def start(
    body: RunRequest,
    identity: IdentityDep,
    db: SessionDep,
    settings: SettingsDep,
    limiter: LimiterDep,
    now: NowDep,
) -> Ticket:
    limiter.check(f"run:{identity.player.id}", settings.run_starts_per_minute)
    run, ticket, challenge, season = runs.start_run(
        db,
        settings,
        now,
        identity.player.id,
        body.division,
        body.ruleset_version,
        body.client_build,
    )
    return Ticket(
        run_id=run.id,
        ticket=ticket,
        division=body.division,
        issued_at=run.issued_at,
        expires_at=run.expires_at,
        challenge=_challenge_view(challenge, season),
    )


@router.post("/runs/{run_id}/finish")
def finish(
    run_id: uuid.UUID,
    body: RunSubmission,
    identity: IdentityDep,
    db: SessionDep,
    settings: SettingsDep,
    now: NowDep,
) -> RunOutcome:
    if any(event.seq != index for index, event in enumerate(body.events, start=1)):
        raise ApiError(422, "invalid_sequence", "Events must be numbered from one without gaps.")

    result, created = runs.finish_run(
        db,
        settings,
        now,
        identity.player.id,
        run_id,
        body.ticket.get_secret_value(),
        body.ruleset_version,
        [(event.tick, _COMMANDS[event.kind]) for event in body.events],
    )
    if created and body.client_coins is not None and body.client_coins != result.coins:
        logger.warning(
            "client and server counted differently",
            extra={
                "run_id": str(run_id),
                "client_coins": body.client_coins,
                "server_coins": result.coins,
                "ruleset_version": body.ruleset_version,
            },
        )

    board = leaderboard.Board(result.division, RULESET_VERSION, result.challenge_id)
    mine, _ = leaderboard.standing(db, board, identity.player.id, neighbours=0)
    best = leaderboard.best_run(db, board, identity.player.id) == run_id
    view = RunView.model_validate(result).model_dump()
    return RunOutcome(**view, rank=mine.rank if mine else None, personal_best=best)


@router.get("/runs/{run_id}")
def read_run(run_id: uuid.UUID, identity: IdentityDep, db: SessionDep, now: NowDep) -> RunView:
    run = db.get(RunSession, run_id)
    if run is None or run.player_id != identity.player.id:
        raise ApiError(404, "run_not_found", "This run does not exist.")
    result = db.get(RunResult, run_id)
    if result is not None:
        return RunView.model_validate(result)
    status: Literal["open", "expired"] = "expired" if now >= run.expires_at else "open"
    return RunView.model_validate(
        {
            "run_id": run.id,
            "challenge_id": run.challenge_id,
            "division": run.division,
            "status": status,
        }
    )


@router.get("/me/runs")
def read_history(
    identity: IdentityDep,
    db: SessionDep,
    page_marker: Annotated[str | None, Query(alias="cursor", max_length=200)] = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> RunPage:
    query = select(RunResult).where(RunResult.player_id == identity.player.id)
    if page_marker is not None:
        moment, last_id = cursor.decode(page_marker, str, str)
        try:
            position = (datetime.fromisoformat(str(moment)), uuid.UUID(str(last_id)))
        except ValueError as error:
            raise ApiError(400, "invalid_cursor", "The page marker is not valid.") from error
        query = query.where(tuple_(RunResult.accepted_at, RunResult.run_id) < position)
    rows = db.scalars(
        query.order_by(RunResult.accepted_at.desc(), RunResult.run_id.desc()).limit(limit + 1)
    ).all()
    shown = rows[:limit]
    more = len(rows) > limit
    marker = (
        cursor.encode(shown[-1].accepted_at.isoformat(), str(shown[-1].run_id)) if more else None
    )
    return RunPage(items=[RunView.model_validate(row) for row in shown], next_cursor=marker)


def _challenge_view(challenge: Challenge, season: Season) -> ChallengeView:
    return ChallengeView(
        id=challenge.id,
        season_id=challenge.season_id,
        world_id=challenge.world_id,
        ruleset_id=challenge.ruleset_id,
        ruleset_version=challenge.ruleset_version,
        seed=challenge.seed,
        starts_at=season.starts_at,
        ends_at=season.ends_at,
    )
