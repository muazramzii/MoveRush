"""Dependencies shared by the routers."""

import uuid
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select

from app.clock import NowDep
from app.config import Settings
from app.db import SessionDep
from app.errors import ApiError
from app.models import AuthSession, Player
from app.rate_limit import RateLimiter
from app.security import InvalidTokenError, read_access_token

_bearer = HTTPBearer(auto_error=False)


def settings_of(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def limiter_of(request: Request) -> RateLimiter:
    limiter: RateLimiter = request.app.state.limiter
    return limiter


SettingsDep = Annotated[Settings, Depends(settings_of)]
LimiterDep = Annotated[RateLimiter, Depends(limiter_of)]


@dataclass(frozen=True, slots=True)
class Identity:
    player: Player
    session_id: uuid.UUID


def current_identity(
    db: SessionDep,
    settings: SettingsDep,
    limiter: LimiterDep,
    now: NowDep,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> Identity:
    denied = ApiError(
        401, "not_authenticated", "Sign in to continue.", {"WWW-Authenticate": "Bearer"}
    )
    if credentials is None:
        raise denied
    try:
        claims = read_access_token(settings, credentials.credentials, now)
    except InvalidTokenError as error:
        raise denied from error

    # Checked on every request so that signing out takes effect at once, not after expiry.
    player = db.scalar(
        select(Player)
        .join(AuthSession, AuthSession.player_id == Player.id)
        .where(
            Player.id == claims.player_id,
            AuthSession.id == claims.session_id,
            AuthSession.revoked_at.is_(None),
            AuthSession.expires_at > now,
        )
    )
    if player is None:
        raise denied
    limiter.check(f"account:{player.id}", settings.account_requests_per_minute)
    return Identity(player, claims.session_id)


IdentityDep = Annotated[Identity, Depends(current_identity)]


def _address(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def limit_auth_attempts(request: Request, limiter: LimiterDep, settings: SettingsDep) -> None:
    limiter.check(f"auth:{_address(request)}", settings.auth_attempts_per_minute)


def limit_public_reads(request: Request, limiter: LimiterDep, settings: SettingsDep) -> None:
    limiter.check(f"read:{_address(request)}", settings.public_reads_per_minute)
