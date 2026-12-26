"""Ranked runs: issue a ticket, take the commands back, count the coins here."""

import hashlib
import hmac
import uuid
from collections.abc import Sequence
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.config import Settings
from app.errors import ApiError
from app.models import Challenge, RunResult, RunSession, Season
from app.security import hash_token, new_opaque_token
from app.services.challenges import current_challenge
from app.services.progression import reward_run
from app.simulation.coin_sprint import (
    RULESET_VERSION,
    TICK_MS,
    TICK_RATE,
    Command,
    TraceError,
    replay,
)
from app.simulation.coin_sprint import RunResult as Counted

Trace = Sequence[tuple[int, int]]

# Lane changes, jumps and slides per second. Nobody moves their body this often, so a camera run
# above it is a tracking fault or a script. It stays off the board without accusing anyone.
MAX_BODY_ACTIONS_PER_SECOND = 5
_BODY_ACTIONS = {Command.LEFT, Command.RIGHT, Command.JUMP, Command.SLIDE}


def start_run(
    db: Session,
    settings: Settings,
    now: datetime,
    player_id: uuid.UUID,
    division: str,
    ruleset_version: int,
    client_build: str,
) -> tuple[RunSession, str, Challenge, Season]:
    _require_ruleset(ruleset_version)
    challenge, season = current_challenge(db, now)
    ticket, ticket_hash = new_opaque_token()
    run = RunSession(
        player_id=player_id,
        challenge_id=challenge.id,
        division=division,
        ticket_hash=ticket_hash,
        client_build=client_build,
        issued_at=now,
        expires_at=now + timedelta(seconds=settings.run_ticket_seconds),
    )
    db.add(run)
    db.flush()
    return run, ticket, challenge, season


def finish_run(
    db: Session,
    settings: Settings,
    now: datetime,
    player_id: uuid.UUID,
    run_id: uuid.UUID,
    ticket: str,
    ruleset_version: int,
    trace: Trace,
) -> tuple[RunResult, bool]:
    """Returns the stored result and whether this call created it."""
    # The row lock serialises repeated submissions, so exactly one of them can create the result.
    run = db.get(RunSession, run_id, with_for_update=True)
    if run is None or run.player_id != player_id:
        raise ApiError(404, "run_not_found", "This run does not exist.")
    if not hmac.compare_digest(run.ticket_hash, hash_token(ticket)):
        raise ApiError(403, "invalid_ticket", "The ticket does not belong to this run.")

    digest = _digest(trace)
    stored = db.get(RunResult, run_id)
    if stored is not None:
        if stored.trace_digest != digest:
            raise ApiError(409, "run_already_finished", "This run already has a result.")
        return stored, False

    _require_ruleset(ruleset_version)
    if now >= run.expires_at:
        raise ApiError(410, "run_expired", "The ticket for this run has expired.")

    challenge = db.get_one(Challenge, run.challenge_id)
    if challenge.ruleset_version != RULESET_VERSION:
        raise ApiError(410, "run_expired", "The rules have changed since this run started.")
    counted = Counted(coins=0, distance_mm=0, cleared=0, crashed=False, ticks=0)
    status, reason = "accepted", None
    try:
        counted = replay(challenge.seed, trace)
    except TraceError:
        status, reason = "rejected", "invalid_trace"
    else:
        # A run lasts until its first hit. Nobody can have played it faster than the clock.
        if now < run.issued_at + timedelta(milliseconds=counted.ticks * TICK_MS):
            raise ApiError(409, "run_too_early", "The run cannot be over yet.")
        if run.division != "keyboard" and _is_beyond_a_body(trace):
            status, reason = "unranked", "unusual_input"

    result = RunResult(
        run_id=run.id,
        player_id=player_id,
        challenge_id=run.challenge_id,
        division=run.division,
        status=status,
        reason=reason,
        coins=counted.coins,
        cleared=counted.cleared,
        hits=int(counted.crashed),
        best_combo=counted.cleared,
        distance_mm=counted.distance_mm,
        score=counted.score,
        trace_digest=digest,
        accepted_at=now,
    )
    db.add(result)
    db.flush()
    if status == "accepted":
        reward_run(db, settings, now, result)
    return result, True


def _require_ruleset(version: int) -> None:
    if version != RULESET_VERSION:
        raise ApiError(409, "update_required", "This game version cannot play ranked runs.")


def _digest(trace: Trace) -> bytes:
    return hashlib.sha256(",".join(f"{tick}:{kind}" for tick, kind in trace).encode()).digest()


def _is_beyond_a_body(trace: Trace) -> bool:
    ticks = [tick for tick, kind in trace if kind in _BODY_ACTIONS]
    return any(
        later - earlier < TICK_RATE
        for earlier, later in zip(ticks, ticks[MAX_BODY_ACTIONS_PER_SECOND:], strict=False)
    )
