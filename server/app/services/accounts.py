"""Local accounts: sign-up, sign-in and refresh-token rotation."""

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import Settings
from app.errors import ApiError
from app.models import AuthSession, LocalCredential, Player, RefreshToken
from app.names import display_name_key
from app.security import (
    AccessClaims,
    hash_password,
    hash_token,
    issue_access_token,
    new_opaque_token,
    verify_password,
)
from app.services.progression import grant_starters


@dataclass(frozen=True, slots=True)
class TokenPair:
    access_token: str
    refresh_token: str
    expires_in: int


def register(
    db: Session, settings: Settings, now: datetime, username: str, password: str, display_name: str
) -> tuple[Player, TokenPair]:
    player = Player(
        auth_subject=f"local:{uuid.uuid4()}",
        display_name=display_name,
        display_name_key=display_name_key(display_name),
        created_at=now,
    )
    password_hash = hash_password(password)
    try:
        db.add(player)
        db.flush()
        db.add(LocalCredential(player_id=player.id, username=username, password_hash=password_hash))
        db.flush()
    except IntegrityError as error:
        raise name_conflict(error) from error
    grant_starters(db, now, player.id)
    return player, _open_session(db, settings, now, player.id)


def sign_in(
    db: Session, settings: Settings, now: datetime, username: str, password: str
) -> tuple[Player, TokenPair]:
    credential = db.scalar(select(LocalCredential).where(LocalCredential.username == username))
    if not verify_password(credential.password_hash if credential else None, password):
        raise ApiError(401, "invalid_credentials", "The username or password is wrong.")
    player = db.get_one(Player, credential.player_id) if credential else None
    if player is None:
        raise ApiError(401, "invalid_credentials", "The username or password is wrong.")
    return player, _open_session(db, settings, now, player.id)


def refresh(db: Session, settings: Settings, now: datetime, token: str) -> TokenPair:
    invalid = ApiError(401, "invalid_refresh_token", "Sign in again.")
    # The lock makes two simultaneous uses of one token resolve to one winner.
    stored = db.get(RefreshToken, hash_token(token), with_for_update=True)
    if stored is None:
        raise invalid

    session = db.get_one(AuthSession, stored.session_id, with_for_update=True)
    if session.revoked_at is not None or now >= session.expires_at:
        raise invalid

    if stored.used_at is not None:
        # Someone holds a copy of an old token. Which party is honest is unknown, so both stop.
        session.revoked_at = now
        db.commit()
        raise invalid

    stored.used_at = now
    return _issue(db, settings, now, session)


def sign_out(db: Session, session_id: uuid.UUID, now: datetime) -> None:
    db.get_one(AuthSession, session_id).revoked_at = now


def confirm_password(db: Session, player_id: uuid.UUID, password: str) -> None:
    credential = db.get(LocalCredential, player_id)
    if not verify_password(credential.password_hash if credential else None, password):
        raise ApiError(403, "invalid_credentials", "The password is wrong.")


def name_conflict(error: IntegrityError) -> ApiError:
    if "display_name_key" in str(error.orig):
        return ApiError(409, "display_name_taken", "This display name is taken.")
    if "username" in str(error.orig):
        return ApiError(409, "username_taken", "This username is taken.")
    raise error


def _open_session(
    db: Session, settings: Settings, now: datetime, player_id: uuid.UUID
) -> TokenPair:
    # Old devices leave rows behind. Clearing them here keeps the table small without a scheduler.
    db.execute(
        delete(AuthSession).where(AuthSession.player_id == player_id, AuthSession.expires_at <= now)
    )
    session = AuthSession(
        player_id=player_id,
        created_at=now,
        expires_at=now + timedelta(days=settings.refresh_token_days),
    )
    db.add(session)
    db.flush()
    return _issue(db, settings, now, session)


def _issue(db: Session, settings: Settings, now: datetime, session: AuthSession) -> TokenPair:
    token, token_hash = new_opaque_token()
    db.add(RefreshToken(token_hash=token_hash, session_id=session.id, issued_at=now))
    access = issue_access_token(settings, AccessClaims(session.player_id, session.id), now)
    return TokenPair(access, token, settings.access_token_seconds)
