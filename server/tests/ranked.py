"""Plays stored runs through the public API."""

from typing import Any

from sqlalchemy import Engine, text

from app.simulation.coin_sprint import RULESET_VERSION
from tests.conftest import Account, FakeClock
from tests.golden import StoredRun


def use_seed(engine: Engine, account: Account, seed: int) -> None:
    """Points this week's challenge at the course a stored run was recorded on."""
    account.client.get("/api/v1/challenges/current")
    with engine.begin() as connection:
        connection.execute(text("UPDATE challenges SET seed = :seed"), {"seed": seed})


def start(account: Account, division: str = "keyboard") -> dict[str, Any]:
    response = account.post(
        "/runs/start",
        {"division": division, "ruleset_version": RULESET_VERSION, "client_build": "0.4.0"},
    )
    assert response.status_code == 201, response.text
    body: dict[str, Any] = response.json()
    return body


def submission(ticket: dict[str, Any], stored: StoredRun, **changes: Any) -> dict[str, Any]:
    return {
        "ticket": ticket["ticket"],
        "ruleset_version": RULESET_VERSION,
        "events": stored.events,
        **changes,
    }


def finish(account: Account, ticket: dict[str, Any], body: dict[str, Any]) -> Any:
    return account.post(f"/runs/{ticket['run_id']}/finish", body)


def play(
    engine: Engine,
    clock: FakeClock,
    account: Account,
    stored: StoredRun,
    division: str = "keyboard",
) -> dict[str, Any]:
    use_seed(engine, account, stored.seed)
    ticket = start(account, division)
    clock.advance(seconds=121)
    response = finish(account, ticket, submission(ticket, stored))
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body
