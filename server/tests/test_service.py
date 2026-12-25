"""Health, migrations and behaviour that is the same for every endpoint."""

from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from fastapi.testclient import TestClient
from sqlalchemy import Engine, inspect

import app.models  # noqa: F401
from app.config import Settings
from app.db import Base
from app.main import create_app
from tests.conftest import Account, FakeClock, alembic_config


def test_health(client: TestClient) -> None:
    assert client.get("/health/live").json() == {"status": "ok"}
    assert client.get("/health/ready").json() == {"status": "ok", "database": "ok"}


def test_lost_database_is_reported_without_details(settings: Settings, clock: FakeClock) -> None:
    broken = Settings.model_validate(
        {
            **settings.model_dump(),
            "database_url": "postgresql+psycopg://nobody:hidden-value@127.0.0.1:1/none",
        }
    )
    with TestClient(create_app(broken, clock)) as client:
        assert client.get("/health/live").status_code == 200
        response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "service_unavailable"
    assert "hidden-value" not in response.text and "127.0.0.1" not in response.text


def test_unknown_paths_use_the_error_shape(client: TestClient) -> None:
    response = client.get("/api/v1/nothing")
    error = response.json()["error"]
    assert (response.status_code, error["code"]) == (404, "not_found")
    assert error["request_id"] == response.headers["X-Request-ID"]


def test_large_bodies_are_refused(client: TestClient, settings: Settings) -> None:
    body = b'{"username": "' + b"a" * settings.max_body_bytes + b'"}'
    headers = {"Content-Type": "application/json"}
    response = client.post("/api/v1/auth/login", content=body, headers=headers)
    assert (response.status_code, response.json()["error"]["code"]) == (413, "body_too_large")


def test_api_description_is_off_by_default(client: TestClient) -> None:
    assert client.get("/openapi.json").status_code == 404


def test_every_private_endpoint_needs_a_token(settings: Settings, client: TestClient) -> None:
    """Fails when a new endpoint is added without a decision about who may call it."""
    public = {
        "/health/live",
        "/health/ready",
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/refresh",
        "/api/v1/challenges/current",
        "/api/v1/leaderboards",
    }
    documented = create_app(settings.model_copy(update={"expose_docs": True})).openapi()["paths"]
    for path, methods in documented.items():
        if path in public:
            continue
        for method in methods:
            url = path.replace("{run_id}", "00000000-0000-0000-0000-000000000000")
            response = client.request(method, url.replace("{mission_id}", "any"))
            assert response.status_code == 401, f"{method} {path}"


def test_migrations_match_the_models(engine: Engine) -> None:
    with engine.connect() as connection:
        context = MigrationContext.configure(connection, opts={"compare_server_default": True})
        assert compare_metadata(context, Base.metadata) == []


def test_migrations_go_down_and_up_again(
    engine: Engine, database_url: str, account: Account
) -> None:
    config = alembic_config(database_url)
    command.downgrade(config, "0001")
    assert account.get("/me").status_code == 200, "Upgrading must keep existing players."
    command.upgrade(config, "head")
    assert account.get("/me").status_code == 200
    command.downgrade(config, "base")
    assert inspect(engine).get_table_names() == ["alembic_version"]
    command.upgrade(config, "head")
