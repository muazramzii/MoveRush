from collections.abc import Callable
from datetime import UTC, datetime
from functools import partial
from typing import Any

import pytest
from sqlalchemy import Engine, text

from app.simulation.coin_sprint import RULESET_VERSION
from tests.conftest import Account, FakeClock, together
from tests.golden import GUIDED, RUNS, StoredRun
from tests.ranked import finish, play, start, submission, use_seed

STORED = RUNS[12]


@pytest.fixture
def ticket(account: Account, engine: Engine, clock: FakeClock) -> dict[str, Any]:
    use_seed(engine, account, STORED.seed)
    issued = start(account)
    clock.advance(seconds=125)
    return issued


def code(response: Any) -> tuple[int, str]:
    return response.status_code, response.json()["error"]["code"]


def count_results(engine: Engine) -> int:
    with engine.connect() as connection:
        return int(connection.scalar(text("SELECT count(*) FROM run_results")) or 0)


def test_the_server_counts_the_coins(account: Account, engine: Engine, clock: FakeClock) -> None:
    result = play(engine, clock, account, STORED)
    assert result["status"] == "accepted"
    assert result["coins"] == STORED.coins
    assert result["distance_mm"] == STORED.distance_mm
    assert (result["rank"], result["personal_best"]) == (1, True)


def test_a_claimed_total_changes_nothing(account: Account, ticket: dict[str, Any]) -> None:
    response = finish(account, ticket, submission(ticket, STORED, client_coins=99_999))
    assert response.json()["coins"] == STORED.coins


def test_everyone_gets_the_same_course(new_account: Callable[..., Account]) -> None:
    first, second = start(new_account()), start(new_account())
    assert first["challenge"] == second["challenge"]
    assert first["ticket"] != second["ticket"]


def test_sending_the_same_run_again_returns_the_same_result(
    account: Account, ticket: dict[str, Any], engine: Engine
) -> None:
    first = finish(account, ticket, submission(ticket, STORED))
    again = finish(account, ticket, submission(ticket, STORED))
    assert first.json() == again.json()
    assert count_results(engine) == 1


def test_simultaneous_submissions_create_one_result(
    account: Account, ticket: dict[str, Any], engine: Engine
) -> None:
    send = partial(finish, account, ticket, submission(ticket, STORED))
    responses = together(*[send] * 6)
    assert [response.status_code for response in responses] == [200] * 6
    assert len({response.text for response in responses}) == 1
    assert count_results(engine) == 1


def test_a_finished_run_cannot_be_replaced(account: Account, ticket: dict[str, Any]) -> None:
    finish(account, ticket, submission(ticket, STORED))
    better = finish(account, ticket, submission(ticket, GUIDED[0]))
    assert code(better) == (409, "run_already_finished")


@pytest.mark.parametrize("stored", [GUIDED[0], STORED], ids=["whole run", "early hit"])
def test_a_run_cannot_be_over_before_it_was_played(
    account: Account, engine: Engine, clock: FakeClock, stored: StoredRun
) -> None:
    use_seed(engine, account, stored.seed)
    ticket = start(account)
    clock.advance(seconds=stored.ticks / 50 - 0.1)
    early = finish(account, ticket, submission(ticket, stored))
    assert code(early) == (409, "run_too_early")
    clock.advance(seconds=0.1)
    result = finish(account, ticket, submission(ticket, stored)).json()
    assert (result["status"], result["hits"]) == ("accepted", int(stored.crashed))


def test_playing_on_after_the_hit_is_rejected(account: Account, ticket: dict[str, Any]) -> None:
    late = {"seq": len(STORED.events) + 1, "tick": STORED.ticks, "kind": "pace_start"}
    body = submission(ticket, STORED, events=[*STORED.events, late])
    result = finish(account, ticket, body).json()
    assert (result["status"], result["reason"]) == ("rejected", "invalid_trace")


def test_runs_of_older_rules_keep_their_board(
    account: Account, engine: Engine, clock: FakeClock
) -> None:
    old = play(engine, clock, account, STORED)
    with engine.begin() as connection:
        connection.execute(text("UPDATE challenges SET ruleset_version = 1"))
    boards = account.client.get(
        "/api/v1/leaderboards", params={"division": "keyboard", "scope": "all_time"}
    ).json()
    assert boards["items"] == []
    assert account.get(f"/runs/{old['run_id']}").json()["coins"] == STORED.coins


def test_an_expired_ticket_is_refused(
    account: Account, ticket: dict[str, Any], clock: FakeClock
) -> None:
    clock.advance(minutes=30)
    assert code(finish(account, ticket, submission(ticket, STORED))) == (410, "run_expired")
    assert account.get(f"/runs/{ticket['run_id']}").json()["status"] == "expired"


def test_a_ticket_belongs_to_one_player_and_one_run(
    account: Account, ticket: dict[str, Any], new_account: Callable[..., Account]
) -> None:
    thief = new_account("Thief")
    stolen = finish(thief, ticket, submission(ticket, STORED))
    assert code(stolen) == (404, "run_not_found")
    assert code(thief.get(f"/runs/{ticket['run_id']}")) == (404, "run_not_found")

    other = start(account)
    swapped = finish(account, ticket, submission(other, STORED))
    assert code(swapped) == (403, "invalid_ticket")


@pytest.mark.parametrize(
    ("changes", "expected"),
    [
        ({"ruleset_version": 1}, (409, "update_required")),
        ({"ruleset_version": "1"}, (422, "validation_error")),
        ({"coins": 500}, (422, "validation_error")),
        ({"client_coins": -1}, (422, "validation_error")),
        ({"events": [{"seq": 1, "tick": 6000, "kind": "jump"}]}, (422, "validation_error")),
        ({"events": [{"seq": 1, "tick": -1, "kind": "jump"}]}, (422, "validation_error")),
        ({"events": [{"seq": 1, "tick": 1.5, "kind": "jump"}]}, (422, "validation_error")),
        ({"events": [{"seq": 1, "tick": 1, "kind": "coin"}]}, (422, "validation_error")),
        ({"events": [{"seq": 2, "tick": 1, "kind": "jump"}]}, (422, "invalid_sequence")),
        (
            {"events": [{"seq": 1, "tick": 1, "kind": "jump"}] * 2},
            (422, "invalid_sequence"),
        ),
    ],
)
def test_malformed_submissions_do_not_use_up_the_ticket(
    account: Account,
    ticket: dict[str, Any],
    changes: dict[str, Any],
    expected: tuple[int, str],
) -> None:
    assert code(finish(account, ticket, submission(ticket, STORED, **changes))) == expected
    assert finish(account, ticket, submission(ticket, STORED)).status_code == 200


def test_time_running_backwards_is_rejected_for_good(
    account: Account, ticket: dict[str, Any]
) -> None:
    events = [{"seq": 1, "tick": 50, "kind": "jump"}, {"seq": 2, "tick": 10, "kind": "jump"}]
    result = finish(account, ticket, submission(ticket, STORED, events=events)).json()
    assert (result["status"], result["reason"], result["rank"]) == (
        "rejected",
        "invalid_trace",
        None,
    )
    retry = finish(account, ticket, submission(ticket, STORED))
    assert code(retry) == (409, "run_already_finished")


@pytest.mark.parametrize(
    ("division", "status"),
    [("motion", "unranked"), ("motion_assisted", "unranked"), ("keyboard", "accepted")],
)
def test_input_no_body_can_make_is_not_ranked_as_motion(
    account: Account, engine: Engine, clock: FakeClock, division: str, status: str
) -> None:
    # On this course the runner collects something before the first hit. Without coins there is no rank.
    use_seed(engine, account, GUIDED[0].seed)
    ticket = start(account, division)
    clock.advance(seconds=121)
    events = [{"seq": 1, "tick": 0, "kind": "pace_start"}]
    events += [{"seq": n, "tick": n * 5, "kind": "jump"} for n in range(2, 12)]
    body = {"ticket": ticket["ticket"], "ruleset_version": RULESET_VERSION, "events": events}
    result = finish(account, ticket, body).json()
    assert result["status"] == status
    assert (result["rank"] is None) == (status == "unranked")


def test_ordinary_motion_is_ranked(account: Account, engine: Engine, clock: FakeClock) -> None:
    result = play(engine, clock, account, GUIDED[0], "motion")
    assert (result["status"], result["coins"]) == ("accepted", GUIDED[0].coins)


def test_history_is_paged_newest_first(account: Account, engine: Engine, clock: FakeClock) -> None:
    played = [play(engine, clock, account, stored)["run_id"] for stored in RUNS[10:15]]
    seen: list[str] = []
    marker = None
    for _ in range(5):
        params = {"limit": 2, **({"cursor": marker} if marker else {})}
        body = account.get("/me/runs", **params).json()
        seen += [item["run_id"] for item in body["items"]]
        marker = body["next_cursor"]
        if marker is None:
            break
    assert seen == played[::-1]


@pytest.mark.parametrize("marker", ["%%%", "e30", "WzFd", "WyJ4IiwieSJd"])
def test_broken_page_markers_are_refused(account: Account, marker: str) -> None:
    assert code(account.get("/me/runs", cursor=marker)) == (400, "invalid_cursor")


def test_the_week_turns_on_monday_in_kuala_lumpur(account: Account, clock: FakeClock) -> None:
    def current() -> dict[str, Any]:
        body: dict[str, Any] = account.client.get("/api/v1/challenges/current").json()
        return body

    clock.now = datetime(2026, 12, 27, 15, 59, 59, tzinfo=UTC)
    before = current()
    clock.advance(seconds=1)
    after = current()

    assert before["season_id"] == "2026-W52"
    assert after["season_id"] == "2026-W53"
    assert before["ends_at"] == after["starts_at"] == "2026-12-27T16:00:00Z"
    assert current()["seed"] == after["seed"]


def test_run_starts_are_limited(account: Account) -> None:
    app: Any = account.client.app
    app.state.settings.run_starts_per_minute = 2
    start(account)
    start(account)
    body = {"division": "keyboard", "ruleset_version": RULESET_VERSION, "client_build": "0.4.0"}
    assert code(account.post("/runs/start", body)) == (429, "rate_limited")
