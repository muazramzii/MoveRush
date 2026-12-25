"""Local sign-in. Playing offline as a guest never needs any of this."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from pydantic import AfterValidator, Field, SecretStr, model_validator

from app.clock import NowDep
from app.db import SessionDep
from app.deps import IdentityDep, SettingsDep, limit_auth_attempts
from app.names import clean_display_name
from app.schemas import Payload, View
from app.services import accounts

router = APIRouter(prefix="/auth", tags=["auth"])

Username = Annotated[str, Field(pattern=r"^[a-z0-9_]{3,24}$")]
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
    refresh_token: SecretStr = Field(max_length=200)


class Tokens(View):
    access_token: str
    refresh_token: str
    expires_in: int
    token_type: str = "Bearer"  # noqa: S105


class SignedIn(Tokens):
    player_id: uuid.UUID
    display_name: str


@router.post("/register", status_code=201, dependencies=[Depends(limit_auth_attempts)])
def register(body: Registration, db: SessionDep, settings: SettingsDep, now: NowDep) -> SignedIn:
    player, pair = accounts.register(
        db, settings, now, body.username, body.password.get_secret_value(), body.display_name
    )
    return _signed_in(player.id, player.display_name, pair)


@router.post("/login", dependencies=[Depends(limit_auth_attempts)])
def login(body: Credentials, db: SessionDep, settings: SettingsDep, now: NowDep) -> SignedIn:
    player, pair = accounts.sign_in(
        db, settings, now, body.username, body.password.get_secret_value()
    )
    return _signed_in(player.id, player.display_name, pair)


@router.post("/refresh", dependencies=[Depends(limit_auth_attempts)])
def refresh(body: RefreshRequest, db: SessionDep, settings: SettingsDep, now: NowDep) -> Tokens:
    return Tokens.model_validate(
        accounts.refresh(db, settings, now, body.refresh_token.get_secret_value())
    )


@router.post("/logout", status_code=204)
def logout(identity: IdentityDep, db: SessionDep, now: NowDep) -> Response:
    accounts.sign_out(db, identity.session_id, now)
    return Response(status_code=204)


def _signed_in(player_id: uuid.UUID, display_name: str, pair: accounts.TokenPair) -> SignedIn:
    return SignedIn(
        access_token=pair.access_token,
        refresh_token=pair.refresh_token,
        expires_in=pair.expires_in,
        player_id=player_id,
        display_name=display_name,
    )
