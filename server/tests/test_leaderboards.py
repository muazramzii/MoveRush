from collections.abc import Callable
from typing import Any

import pytest
from sqlalchemy import Engine, text

from app.simulation.coin_sprint import RULESET_VERSION
from tests.conftest import Account, FakeClock
from tests.golden import RUNS
from tests.ranked import finish, play, start

LOW, HIGH = sorted(RUNS[10:12], key=lambda run: run.coins)


def board(account: Account, **params: Any) -> dict[str, Any]:
    params = {"division": "keyboard", **params}
    body: dict[str, Any] = account.client.get("/api/v1/leaderboards", params=params).json()
    return body


def names(account: Account, **params: Any) -> list[str]:
    return [item["display_name"] for item in board(account, **params)["items"]]


def set_result(engine: Engine, run_id: str, **values: Any) -> None:
    columns = ", ".join(f"{name} = :{name}" for name in values)
    with engine.begin() as connection:
        connection.execute(
            text(f"UPDATE run_results SET {columns} WHERE run_id = :run_id"),  # noqa: S608
            {**values, "run_id": run_id},
        )


def test_only_the_best_run_counts(account: Account, engine: Engine, clock: FakeClock) -> None:
    assert play(engine, clock, account, HIGH)["personal_best"] is True
    assert play(engine, clock, account, LOW)["personal_best"] is False
    items = board(account)["items"]
    assert [(item["rank"], item["coins"]) for item in items] == [(1, HIGH.coins)]


def test_ties_are_settled_in_the_declared_order(
    new_account: Callable[..., Account], engine: Engine, clock: FakeClock
) -> None:
    players = {name: new_account(name) for name in ("Early", "Late", "Cleaner", "Richer")}
    results = {name: play(engine, clock, player, LOW) for name, player in players.items()}
    moment = results["Early"]["accepted_at"]
    set_result(engine, results["Early"]["run_id"], coins=100, cleared=10)
    set_result(engine, results["Late"]["run_id"], coins=100, cleared=10)
    set_result(engine, results["Cleaner"]["run_id"], coins=100, cleared=11)
    set_result(engine, results["Richer"]["run_id"], coins=101, cleared=0)
    assert names(players["Early"]) == ["Richer", "Cleaner", "Early", "Late"]

    set_result(engine, results["Late"]["run_id"], accepted_at=moment)
    expected = sorted(("Early", "Late"), key=lambda name: players[name].player_id)
    assert names(players["Early"])[2:] == expected


def test_boards_are_separate(
    new_account: Callable[..., Account], engine: Engine, clock: FakeClock
) -> None:
    keyboard, motion = new_account("Keys"), new_account("Mover")
    play(engine, clock, keyboard, LOW)
    play(engine, clock, motion, RUNS[0], "motion")
    keyboard.patch("/me", {"country": "MY"})

    assert names(keyboard) == ["Keys"]
    assert names(keyboard, division="motion") == ["Mover"]
    assert names(keyboard, country="MY") == ["Keys"]
    assert names(keyboard, country="SG") == []


def test_past_weeks_stay_readable(account: Account, engine: Engine, clock: FakeClock) -> None:
    play(engine, clock, account, HIGH)
    last_week = board(account)["challenge_id"]
    clock.advance(days=7)
    assert names(account) == []
    assert names(account, challenge_id=last_week) == [account.display_name]
    assert names(account, scope="all_time") == [account.display_name]


def test_players_can_hide_and_still_see_their_best(
    account: Account, engine: Engine, clock: FakeClock
) -> None:
    account.patch("/me", {"on_leaderboard": False})
    result = play(engine, clock, account, HIGH)
    assert (result["rank"], result["personal_best"]) == (None, True)
    assert names(account) == []


def test_a_run_without_coins_is_no_personal_best(account: Account, clock: FakeClock) -> None:
    ticket = start(account)
    clock.advance(seconds=121)
    body = {"ticket": ticket["ticket"], "ruleset_version": RULESET_VERSION, "events": []}
    result = finish(account, ticket, body).json()
    assert (result["status"], result["coins"]) == ("accepted", 0)
    assert (result["rank"], result["personal_best"]) == (None, False)


def test_paging_and_nearby_ranks(
    new_account: Callable[..., Account], engine: Engine, clock: FakeClock
) -> None:
    players = [new_account(f"Player {index:02d}") for index in range(9)]
    for index, player in enumerate(players):
        run_id = play(engine, clock, player, LOW)["run_id"]
        set_result(engine, run_id, coins=500 - index)

    first = board(players[0], limit=4)
    second = board(players[0], limit=4, cursor=first["next_cursor"])
    third = board(players[0], limit=4, cursor=second["next_cursor"])
    ranks = [item["rank"] for part in (first, second, third) for item in part["items"]]
    assert ranks == list(range(1, 10))
    assert third["next_cursor"] is None

    standing = players[5].get("/leaderboards/me", division="keyboard").json()
    assert standing["me"]["rank"] == 6
    assert [item["rank"] for item in standing["nearby"]] == [3, 4, 5, 6, 7, 8, 9]


def test_no_standing_without_a_run(account: Account) -> None:
    standing = account.get("/leaderboards/me", division="keyboard").json()
    assert (standing["me"], standing["nearby"]) == (None, [])


def test_private_details_are_not_listed(account: Account, engine: Engine, clock: FakeClock) -> None:
    play(engine, clock, account, HIGH)
    item = board(account)["items"][0]
    assert account.username not in str(item)
    assert account.player_id not in str(item)


@pytest.mark.parametrize(
    ("params", "status"),
    [
        ({"division": "cheats"}, 422),
        ({"country": "my"}, 422),
        ({"limit": 101}, 422),
        ({"cursor": "%%%"}, 400),
        ({"challenge_id": "nothing"}, 404),
        ({"scope": "all_time", "challenge_id": "any"}, 400),
    ],
)
def test_bad_filters_are_refused(account: Account, params: dict[str, Any], status: int) -> None:
    query = {"division": "keyboard", **params}
    assert account.client.get("/api/v1/leaderboards", params=query).status_code == status
