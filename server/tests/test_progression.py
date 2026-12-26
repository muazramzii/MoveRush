from collections.abc import Callable
from functools import partial
from typing import Any

import pytest
from sqlalchemy import Engine, inspect, text

from app.services.progression import level_for
from app.simulation.coin_sprint import RULESET_VERSION
from tests.conftest import PASSWORD, Account, FakeClock, together
from tests.golden import GUIDED, RUNS
from tests.ranked import finish, play, start, submission, use_seed

STORED = GUIDED[0]


def progress(account: Account) -> dict[str, Any]:
    body: dict[str, Any] = account.get("/me/progress").json()
    return body


def missions(account: Account) -> dict[str, dict[str, Any]]:
    return {item["id"]: item for item in account.get("/missions").json()}


@pytest.mark.parametrize(("xp", "level"), [(0, 1), (99, 1), (100, 2), (399, 2), (400, 3), (900, 4)])
def test_levels(xp: int, level: int) -> None:
    assert level_for(xp) == level


def test_a_run_pays_once(account: Account, engine: Engine, clock: FakeClock) -> None:
    use_seed(engine, account, STORED.seed)
    ticket = start(account)
    clock.advance(seconds=121)
    for _ in range(3):
        assert finish(account, ticket, submission(ticket, STORED)).status_code == 200
    state = progress(account)
    assert state["wallet_coins"] == STORED.coins // 10
    assert state["xp"] > 0
    assert state["version"] == 1


def test_payouts_stop_at_the_daily_limit(
    account: Account, engine: Engine, clock: FakeClock
) -> None:
    earned = STORED.coins // 10
    assert 4 * earned < 150 < 6 * earned
    for _ in range(4):
        play(engine, clock, account, STORED)
    assert progress(account)["wallet_coins"] == 4 * earned
    for _ in range(2):
        play(engine, clock, account, STORED)
    assert progress(account)["wallet_coins"] == 150
    clock.advance(days=1)
    play(engine, clock, account, STORED)
    assert progress(account)["wallet_coins"] == 150 + earned


def test_a_run_that_ends_at_once_is_not_a_played_run(
    account: Account, engine: Engine, clock: FakeClock
) -> None:
    short = next(run for run in RUNS if run.cleared < 5)
    play(engine, clock, account, short)
    assert missions(account)["first_run"]["progress"] == 0
    play(engine, clock, account, STORED)
    play(engine, clock, account, STORED)
    after = missions(account)
    assert after["first_run"]["progress"] == 1
    assert {item["progress"] for item in after.values() if item["metric"] == "days"} == {1}


def test_unranked_runs_pay_nothing(account: Account, clock: FakeClock) -> None:
    ticket = start(account, "motion")
    clock.advance(seconds=121)
    events: list[dict[str, Any]] = [{"seq": 1, "tick": 0, "kind": "pace_start"}]
    events += [{"seq": n, "tick": n * 5, "kind": "jump"} for n in range(2, 12)]
    body = {"ticket": ticket["ticket"], "ruleset_version": RULESET_VERSION, "events": events}
    assert finish(account, ticket, body).json()["status"] == "unranked"
    assert progress(account)["wallet_coins"] == 0
    assert missions(account)["first_run"]["progress"] == 0


def test_mission_rewards_are_paid_once(account: Account, engine: Engine, clock: FakeClock) -> None:
    early = account.post("/missions/first_run/claim")
    assert (early.status_code, early.json()["error"]["code"]) == (409, "mission_incomplete")
    play(engine, clock, account, STORED)
    before = progress(account)["wallet_coins"]

    responses = together(*[partial(account.post, "/missions/first_run/claim")] * 5)
    assert [response.status_code for response in responses] == [200] * 5
    assert progress(account)["wallet_coins"] == before + 50
    assert missions(account)["first_run"]["claimed"] is True


def test_claiming_while_a_run_finishes_never_blocks(
    new_account: Callable[..., Account], engine: Engine, clock: FakeClock
) -> None:
    """Both touch the wallet and the mission. Taking them in a different order would deadlock."""
    for _ in range(12):
        player = new_account()
        play(engine, clock, player, STORED)
        ticket = start(player)
        clock.advance(seconds=121)
        responses = together(
            partial(finish, player, ticket, submission(ticket, STORED)),
            partial(player.post, "/missions/first_run/claim"),
        )
        assert [response.status_code for response in responses] == [200, 200]


def test_days_count_once_and_need_not_be_consecutive(
    account: Account, engine: Engine, clock: FakeClock
) -> None:
    play(engine, clock, account, RUNS[12])
    play(engine, clock, account, RUNS[13])
    assert missions(account)["three_days"]["progress"] == 1
    clock.advance(days=2)
    play(engine, clock, account, RUNS[14])
    clock.advance(days=1)
    play(engine, clock, account, RUNS[16])
    assert missions(account)["three_days"]["progress"] == 3

    owned = {item["cosmetic_id"] for item in account.get("/me/inventory").json()}
    assert "trail_aurora" not in owned
    assert account.post("/missions/three_days/claim").status_code == 200
    owned = {item["cosmetic_id"] for item in account.get("/me/inventory").json()}
    assert "trail_aurora" in owned


def test_a_finished_mission_waits_after_the_week(
    account: Account, engine: Engine, clock: FakeClock
) -> None:
    play(engine, clock, account, STORED)
    season = missions(account)["first_run"]["season_id"]
    clock.advance(days=7)
    waiting = [i for i in account.get("/missions").json() if i["season_id"] == season]
    assert [item["id"] for item in waiting] == ["first_run"]
    path = f"/missions/first_run/claim?season_id={season}"
    assert account.post(path).json()["claimed"] is True
    assert account.post("/missions/nothing/claim").status_code == 404


def test_only_owned_items_fit_and_only_in_their_slot(account: Account) -> None:
    def equip(slot: str, cosmetic: str | None) -> Any:
        return account.post("/me/equipment", {"slot": slot, "cosmetic_id": cosmetic})

    def worn() -> set[str]:
        items = account.get("/me/inventory").json()
        return {item["cosmetic_id"] for item in items if item["equipped"]}

    assert worn() == set()
    assert equip("trail", "trail_spark").status_code == 200
    assert worn() == {"trail_spark"}
    assert equip("trail", "trail_aurora").json()["error"]["code"] == "cosmetic_not_owned"
    assert equip("outfit", "trail_spark").status_code == 409
    assert equip("trail", None).status_code == 200
    assert worn() == set()


def test_export_contains_the_player_and_no_secrets(
    account: Account, new_account: Callable[..., Account], engine: Engine, clock: FakeClock
) -> None:
    other = new_account("Somebody")
    play(engine, clock, account, STORED)
    response = account.get("/me/data")
    data = response.json()
    assert data["player"]["id"] == account.player_id
    assert data["run_results"][0]["coins"] == STORED.coins
    assert data["local_credentials"][0]["username"] == account.username
    assert "hash" not in response.text and "argon2" not in response.text
    assert other.player_id not in response.text


def test_deleting_an_account_leaves_nothing(
    account: Account, engine: Engine, clock: FakeClock
) -> None:
    play(engine, clock, account, STORED)

    def delete(password: str) -> int:
        response = account.client.request(
            "DELETE", "/api/v1/me/data", headers=account.headers, json={"password": password}
        )
        return int(response.status_code)

    assert delete("wrong-password") == 403
    assert account.get("/me").status_code == 200
    assert delete(PASSWORD) == 204
    assert account.get("/me").status_code == 401

    with engine.connect() as connection:
        for table in inspect(engine).get_table_names():
            names = {column["name"] for column in inspect(engine).get_columns(table)}
            if "player_id" in names or table in {"players", "refresh_tokens"}:
                count = connection.scalar(text(f"SELECT count(*) FROM {table}"))  # noqa: S608
                assert count == 0, table
