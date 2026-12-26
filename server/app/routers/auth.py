"""Local sign-in. Playing offline as a guest never needs any of this."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, Header, Response
from pydantic import AfterValidator, Field, SecretStr, model_validator

from app.clock import NowDep
from app.config import Settings
from app.db import SessionDep
from app.deps import IdentityDep, SettingsDep, limit_auth_attempts
from app.errors import ApiError
from app.names import clean_display_name
from app.schemas import Payload, View
from app.services import accounts

router = APIRouter(prefix="/auth", tags=["auth"])

Username = Annotated[str, Field(pattern=r"^[a-z0-9_]{3,24}$")]
# Read by the refresh endpoint only, so no other request carries it.
SESSION_COOKIE = "moverush_session"
_COOKIE_PATH = "/api/v1/auth"
DisplayName = Annotated[str, Field(max_length=80), AfterValidator(clean_display_name)]


class Registration(Payload):
    username: Username
    password: SecretStr = Field(min_length=10, max_length=128)
    display_name: DisplayName

    @model_validator(mode="after")
    def _password_differs(self) -> "Registration":
        if self.username in self.password.get_secret_value().lower():
            raise ValueError("The password must not contain the username.")
        return self


class Credentials(Payload):
    username: Username
    password: SecretStr = Field(max_length=128)


class RefreshRequest(Payload):
    refresh_token: SecretStr | None = Field(default=None, max_length=200)


class Tokens(View):
    access_token: str
    # Left out when the browser keeps it in a cookie that no script can read.
    refresh_token: str | None
    expires_in: int
    token_type: str = "Bearer"  # noqa: S105


class SignedIn(Tokens):
    player_id: uuid.UUID
    display_name: str


def _uses_cookie(x_token_store: Annotated[str | None, Header()] = None) -> bool:
    """Whether the browser asks to keep the long-lived token in a cookie.

    No form or link on another site can send this header, and the server allows no other origin.
    So a cookie counts only for requests from the game's own page.
    """
    return x_token_store == "cookie"  # noqa: S105


CookieDep = Annotated[bool, Depends(_uses_cookie)]


@router.post("/register", status_code=201, dependencies=[Depends(limit_auth_attempts)])
def register(
    body: Registration,
    response: Response,
    uses_cookie: CookieDep,
    db: SessionDep,
    settings: SettingsDep,
    now: NowDep,
) -> SignedIn:
    player, pair = accounts.register(
        db, settings, now, body.username, body.password.get_secret_value(), body.display_name
    )
    token = _hand_over(response, settings, pair, uses_cookie)
    return _signed_in(player.id, player.display_name, pair, token)


@router.post("/login", dependencies=[Depends(limit_auth_attempts)])
def login(
    body: Credentials,
    response: Response,
    uses_cookie: CookieDep,
    db: SessionDep,
    settings: SettingsDep,
    now: NowDep,
) -> SignedIn:
    player, pair = accounts.sign_in(
        db, settings, now, body.username, body.password.get_secret_value()
    )
    token = _hand_over(response, settings, pair, uses_cookie)
    return _signed_in(player.id, player.display_name, pair, token)


@router.post("/refresh", dependencies=[Depends(limit_auth_attempts)])
def refresh(
    body: RefreshRequest,
    response: Response,
    uses_cookie: CookieDep,
    db: SessionDep,
    settings: SettingsDep,
    now: NowDep,
    moverush_session: Annotated[str | None, Cookie(max_length=200)] = None,
) -> Tokens:
    sent = body.refresh_token.get_secret_value() if body.refresh_token else None
    token = moverush_session if uses_cookie else sent
    if token is None:
        raise ApiError(401, "invalid_refresh_token", "Sign in again.")
    pair = accounts.refresh(db, settings, now, token)
    return Tokens(
        access_token=pair.access_token,
        refresh_token=_hand_over(response, settings, pair, uses_cookie),
        expires_in=pair.expires_in,
    )


@router.post("/logout", status_code=204)
def logout(identity: IdentityDep, db: SessionDep, now: NowDep) -> Response:
    accounts.sign_out(db, identity.session_id, now)
    response = Response(status_code=204)
    response.delete_cookie(
        SESSION_COOKIE, path=_COOKIE_PATH, secure=True, httponly=True, samesite="strict"
    )
    return response


def _hand_over(
    response: Response, settings: Settings, pair: accounts.TokenPair, uses_cookie: bool
) -> str | None:
    if not uses_cookie:
        return pair.refresh_token
    response.set_cookie(
        SESSION_COOKIE,
        pair.refresh_token,
        max_age=settings.refresh_token_days * 86_400,
        path=_COOKIE_PATH,
        secure=True,
        httponly=True,
        samesite="strict",
    )
    return None


def _signed_in(
    player_id: uuid.UUID, display_name: str, pair: accounts.TokenPair, refresh_token: str | None
) -> SignedIn:
    return SignedIn(
        access_token=pair.access_token,
        refresh_token=refresh_token,
        expires_in=pair.expires_in,
        player_id=player_id,
        display_name=display_name,
    )
