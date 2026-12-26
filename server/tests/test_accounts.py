from collections.abc import Callable
from typing import Any

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.config import Settings, parse_keys
from app.main import create_app
from tests.conftest import KEY_A, KEY_B, PASSWORD, Account, FakeClock


def code(response: Any) -> str:
    return str(response.json()["error"]["code"])


def register(client: TestClient, **changes: str) -> Any:
    body = {"username": "nova", "password": PASSWORD, "display_name": "Nova", **changes}
    return client.post("/api/v1/auth/register", json=body)


def test_sign_up_then_sign_in(client: TestClient) -> None:
    assert register(client).status_code == 201
    response = client.post("/api/v1/auth/login", json={"username": "nova", "password": PASSWORD})
    assert response.status_code == 200
    token = response.json()["access_token"]
    profile = client.get("/api/v1/me", headers={"Authorization": f"Bearer {token}"}).json()
    assert profile["display_name"] == "Nova"
    assert "username" not in profile


def test_password_is_stored_as_argon2(account: Account, engine: Engine) -> None:
    with engine.connect() as connection:
        stored = connection.scalar(text("SELECT password_hash FROM local_credentials"))
    assert stored.startswith("$argon2id$")


@pytest.mark.parametrize("username", ["nova", "nobody"])
def test_wrong_credentials_look_the_same(client: TestClient, username: str) -> None:
    register(client)
    response = client.post(
        "/api/v1/auth/login", json={"username": username, "password": "not-the-password"}
    )
    assert (response.status_code, code(response)) == (401, "invalid_credentials")


@pytest.mark.parametrize(
    "changes",
    [
        {"password": "tiny7"},
        {"password": "xx-nova-xx-nova"},
        {"username": "Nova!"},
        {"display_name": "Admin"},
        {"display_name": "M o v e R u s h"},
        {"display_name": "a<script>"},
        {"extra": "surplus"},
    ],
)
def test_bad_registrations_are_refused(client: TestClient, changes: dict[str, str]) -> None:
    response = register(client, **changes)
    assert response.status_code == 422
    for value in changes.values():
        assert value not in response.text


def test_names_that_look_alike_collide(client: TestClient) -> None:
    register(client, display_name="Neo Runner")
    response = register(client, username="other", display_name="neo_runner")
    assert (response.status_code, code(response)) == (409, "display_name_taken")
    response = register(client, display_name="Someone")
    assert (response.status_code, code(response)) == (409, "username_taken")


def test_access_token_expires(account: Account, clock: FakeClock) -> None:
    headers = account.headers
    assert account.client.get("/api/v1/me", headers=headers).status_code == 200
    clock.advance(seconds=900)
    assert account.client.get("/api/v1/me", headers=headers).status_code == 401


def refresh(client: TestClient, token: str) -> Any:
    return client.post("/api/v1/auth/refresh", json={"refresh_token": token})


def test_refresh_rotates_and_reuse_ends_the_session(account: Account) -> None:
    first = account.tokens["refresh_token"]
    rotated = refresh(account.client, first)
    assert rotated.status_code == 200
    second = rotated.json()
    assert second["refresh_token"] != first

    assert refresh(account.client, first).status_code == 401
    assert refresh(account.client, second["refresh_token"]).status_code == 401
    headers = {"Authorization": f"Bearer {second['access_token']}"}
    assert account.client.get("/api/v1/me", headers=headers).status_code == 401


@pytest.fixture
def browser(client: TestClient) -> TestClient:
    """The page of the game: cookies over a safe connection, and the header of its own requests."""
    client.base_url = client.base_url.copy_with(scheme="https")
    client.headers["X-Token-Store"] = "cookie"
    return client


def test_a_browser_gets_the_long_lived_token_only_as_a_cookie(browser: TestClient) -> None:
    response = register(browser)
    assert response.json()["refresh_token"] is None
    cookie = response.headers["set-cookie"].lower()
    for part in ("httponly", "secure", "samesite=strict", "path=/api/v1/auth;"):
        assert part in cookie
    first = browser.cookies["moverush_session"]
    assert first not in response.text

    renewed = browser.post("/api/v1/auth/refresh", json={})
    assert renewed.status_code == 200
    assert renewed.json()["refresh_token"] is None
    assert browser.cookies["moverush_session"] != first

    headers = {"Authorization": f"Bearer {renewed.json()['access_token']}"}
    assert browser.post("/api/v1/auth/logout", headers=headers).status_code == 204
    assert "moverush_session" not in browser.cookies


def test_a_cookie_alone_does_not_renew_a_session(browser: TestClient) -> None:
    register(browser)
    del browser.headers["X-Token-Store"]
    # This is what another site could make the browser send.
    response = browser.post("/api/v1/auth/refresh", json={})
    assert (response.status_code, code(response)) == (401, "invalid_refresh_token")
    browser.headers["X-Token-Store"] = "cookie"
    assert browser.post("/api/v1/auth/refresh", json={}).status_code == 200


def test_sign_out_revokes_both_tokens(account: Account) -> None:
    assert account.post("/auth/logout").status_code == 204
    assert account.get("/me").status_code == 401
    assert refresh(account.client, account.tokens["refresh_token"]).status_code == 401


def test_expired_sessions_are_cleared_at_sign_in(
    account: Account, engine: Engine, clock: FakeClock
) -> None:
    clock.advance(days=31)
    body = {"username": account.username, "password": PASSWORD}
    assert account.client.post("/api/v1/auth/login", json=body).status_code == 200
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT count(*) FROM auth_sessions")) == 1
        assert connection.scalar(text("SELECT count(*) FROM refresh_tokens")) == 1


def test_forged_tokens_are_refused(account: Account, clock: FakeClock) -> None:
    good = jwt.decode(account.tokens["access_token"], options={"verify_signature": False})

    def attempt(payload: dict[str, object], key: str, kid: str, algorithm: str = "HS256") -> int:
        token = jwt.encode(payload, key, algorithm=algorithm, headers={"kid": kid})
        headers = {"Authorization": f"Bearer {token}"}
        return int(account.client.get("/api/v1/me", headers=headers).status_code)

    assert attempt(good, KEY_A, "a") == 200
    assert attempt(good, KEY_B, "a") == 401
    assert attempt(good, KEY_A, "unknown") == 401
    assert attempt(good, "", "a", "none") == 401
    assert attempt({**good, "aud": "other"}, KEY_A, "a") == 401
    assert attempt({**good, "iss": "other"}, KEY_A, "a") == 401
    assert attempt({k: v for k, v in good.items() if k != "exp"}, KEY_A, "a") == 401


def test_key_rotation_keeps_players_signed_in(
    account: Account, settings: Settings, clock: FakeClock
) -> None:
    def status(keys: str) -> int:
        rotated = settings.model_copy(
            update={
                "jwt_keys": Settings.model_validate(
                    {**settings.model_dump(), "jwt_keys": keys}
                ).jwt_keys
            }
        )
        with TestClient(create_app(rotated, clock)) as client:
            return int(client.get("/api/v1/me", headers=account.headers).status_code)

    assert status(f"b:{KEY_B},a:{KEY_A}") == 200
    assert status(f"b:{KEY_B}") == 401


@pytest.mark.parametrize("keys", ["", "a:short", KEY_A, f"a:{KEY_A},a:{KEY_B}"])
def test_weak_key_settings_stop_the_service(keys: str) -> None:
    with pytest.raises(ValueError):
        parse_keys(keys)


def test_profile_changes_only_allowed_fields(
    account: Account, new_account: Callable[..., Account]
) -> None:
    other = new_account("Lumen")
    changed = account.patch("/me", {"country": "MY", "on_leaderboard": False})
    assert (changed.json()["country"], changed.json()["on_leaderboard"]) == ("MY", False)
    assert account.patch("/me", {"country": None}).json()["country"] is None
    assert account.patch("/me", {"country": "Malaysia"}).status_code == 422
    assert account.patch("/me", {"id": other.player_id}).status_code == 422
    assert account.patch("/me", {}).status_code == 400
    assert code(account.patch("/me", {"display_name": "LUMEN"})) == "display_name_taken"


def test_sign_in_attempts_are_limited(engine: Engine, settings: Settings, clock: FakeClock) -> None:
    strict = settings.model_copy(update={"auth_attempts_per_minute": 3})
    with TestClient(create_app(strict, clock)) as client:
        body = {"username": "nobody", "password": "whatever-it-is"}
        statuses = [client.post("/api/v1/auth/login", json=body).status_code for _ in range(4)]
        limited = client.post("/api/v1/auth/login", json=body)
    assert statuses == [401, 401, 401, 429]
    assert int(limited.headers["Retry-After"]) >= 1
