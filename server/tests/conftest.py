"""Every test talks to a real PostgreSQL that was migrated from empty."""

import os
import threading
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from itertools import count
from pathlib import Path
from typing import Any

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, make_url, text

from app.config import Settings
from app.main import create_app

SERVER_ROOT = Path(__file__).parent.parent
DEFAULT_URL = "postgresql+psycopg://moverush:local-test-only@127.0.0.1:55432/moverush_test"
PASSWORD = "correct-horse-battery"
KEY_A = "test-key-a-" + "a" * 32
KEY_B = "test-key-b-" + "b" * 32


class FakeClock:
    """Starts on a Wednesday so that a few hours never cross a week by accident."""

    def __init__(self) -> None:
        self.now = datetime(2026, 12, 23, 4, 0, tzinfo=UTC)

    def __call__(self) -> datetime:
        return self.now

    def advance(self, **amount: float) -> None:
        self.now += timedelta(**amount)


@dataclass
class Account:
    client: TestClient
    player_id: str
    display_name: str
    username: str
    tokens: dict[str, Any]
    clock: FakeClock
    renewed_at: datetime

    @property
    def headers(self) -> dict[str, str]:
        """Renews the access token like the game does, because tests jump hours ahead."""
        if self.clock.now - self.renewed_at > timedelta(minutes=10):
            body = {"refresh_token": self.tokens["refresh_token"]}
            response = self.client.post("/api/v1/auth/refresh", json=body)
            assert response.status_code == 200, response.text
            self.tokens = response.json()
            self.renewed_at = self.clock.now
        return {"Authorization": f"Bearer {self.tokens['access_token']}"}

    def get(self, path: str, **params: Any) -> Any:
        return self.client.get(f"/api/v1{path}", headers=self.headers, params=params)

    def post(self, path: str, body: Any = None) -> Any:
        return self.client.post(f"/api/v1{path}", headers=self.headers, json=body)

    def patch(self, path: str, body: Any) -> Any:
        return self.client.patch(f"/api/v1{path}", headers=self.headers, json=body)


def together(*calls: Callable[[], Any]) -> list[Any]:
    """Runs the calls at the same moment on separate threads."""
    barrier = threading.Barrier(len(calls))

    def run(call: Callable[[], Any]) -> Any:
        barrier.wait()
        return call()

    with ThreadPoolExecutor(len(calls)) as pool:
        return list(pool.map(run, calls))


@pytest.fixture(scope="session")
def database_url() -> str:
    url = os.environ.get("MOVERUSH_TEST_DATABASE_URL", DEFAULT_URL)
    # The suite empties tables. The name check keeps it away from anything real.
    assert (make_url(url).database or "").endswith("_test"), "Use a database named *_test."
    return url


def alembic_config(url: str) -> Config:
    os.environ["MOVERUSH_DATABASE_URL"] = url
    return Config(str(SERVER_ROOT / "alembic.ini"))


@pytest.fixture(scope="session")
def engine(database_url: str) -> Iterator[Engine]:
    engine = create_engine(database_url)
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
    command.upgrade(alembic_config(database_url), "head")
    yield engine
    engine.dispose()


@pytest.fixture
def settings(database_url: str) -> Settings:
    return Settings(
        database_url=database_url,
        jwt_keys=f"a:{KEY_A}",
        auth_attempts_per_minute=1000,
        run_starts_per_minute=1000,
        account_requests_per_minute=1000,
    )


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock()


@pytest.fixture
def client(engine: Engine, settings: Settings, clock: FakeClock) -> Iterator[TestClient]:
    with TestClient(create_app(settings, clock)) as client:
        yield client
    with engine.begin() as connection:
        connection.execute(text("TRUNCATE players, seasons CASCADE"))


@pytest.fixture
def new_account(client: TestClient, clock: FakeClock) -> Callable[..., Account]:
    numbers = count(1)

    def create(display_name: str | None = None) -> Account:
        number = next(numbers)
        username = f"runner_{number}"
        name = display_name or f"Runner {number}"
        response = client.post(
            "/api/v1/auth/register",
            json={"username": username, "password": PASSWORD, "display_name": name},
        )
        assert response.status_code == 201, response.text
        body = response.json()
        return Account(client, body["player_id"], name, username, body, clock, clock.now)

    return create


@pytest.fixture
def account(new_account: Callable[..., Account]) -> Account:
    return new_account()
