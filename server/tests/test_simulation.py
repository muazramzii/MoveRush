import pytest

from app.simulation.coin_sprint import (
    DURATION_TICKS,
    MAX_COMMANDS_PER_TICK,
    MAX_TRACE_ENTRIES,
    Command,
    RunResult,
    TraceError,
    build_course,
    replay,
)
from tests.golden import RUNS, StoredRun


def test_the_stored_runs_are_complete() -> None:
    assert len(RUNS) == 40


@pytest.mark.parametrize("stored", RUNS, ids=lambda run: str(run.seed))
def test_replay_matches_the_game(stored: StoredRun) -> None:
    assert build_course(stored.seed).digest() == stored.digest
    assert replay(stored.seed, stored.trace) == RunResult(
        coins=stored.coins,
        distance_mm=stored.distance_mm,
        cleared=stored.cleared,
        crashed=stored.crashed,
        ticks=stored.ticks,
    )


def test_score_matches_the_reference() -> None:
    result = RunResult(coins=412, distance_mm=2_840_999, cleared=18, crashed=True, ticks=0)
    assert result.score == 10_700


@pytest.mark.parametrize(
    "trace",
    [
        [(-1, 5)],
        [(DURATION_TICKS, 5)],
        [(10, 5), (9, 1)],
        [(0, 0)],
        [(0, 8)],
        [(5, 3)] * (MAX_COMMANDS_PER_TICK + 1),
        [(tick, 3) for tick in range(MAX_TRACE_ENTRIES + 1)],
    ],
)
def test_malformed_traces_are_refused(trace: list[tuple[int, int]]) -> None:
    with pytest.raises(TraceError):
        replay(1, trace)


def test_a_command_after_the_hit_is_refused() -> None:
    crashed = next(run for run in RUNS if run.crashed)
    late = [*crashed.trace, (crashed.ticks, Command.JUMP)]
    with pytest.raises(TraceError):
        replay(crashed.seed, late)


@pytest.mark.parametrize("seed", [-1, 2**32])
def test_seeds_outside_32_bits_are_refused(seed: int) -> None:
    with pytest.raises(ValueError):
        build_course(seed)
