"""Password hashing and tokens."""

import hashlib
import secrets
import threading
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.config import Settings

_ALGORITHM = "HS256"
_hasher = PasswordHasher()
# Each hash uses 64 MiB, so parallel sign-ins are bounded to keep memory predictable.
_hash_slots = threading.BoundedSemaphore(4)
_UNKNOWN_USER_HASH = _hasher.hash(secrets.token_urlsafe(32))


def hash_password(password: str) -> str:
    with _hash_slots:
        return _hasher.hash(password)


def verify_password(stored: str | None, password: str) -> bool:
    """Takes as long for an unknown user as for a wrong password."""
    with _hash_slots:
        try:
            _hasher.verify(stored or _UNKNOWN_USER_HASH, password)
        except (VerificationError, InvalidHashError):
            return False
    return stored is not None


def new_opaque_token() -> tuple[str, bytes]:
    token = secrets.token_urlsafe(32)
    return token, hash_token(token)


def hash_token(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


@dataclass(frozen=True, slots=True)
class AccessClaims:
    player_id: uuid.UUID
    session_id: uuid.UUID


class InvalidTokenError(Exception):
    pass


def issue_access_token(settings: Settings, claims: AccessClaims, now: datetime) -> str:
    kid, secret = next(iter(settings.signing_keys.items()))
    payload = {
        "iss": settings.jwt_issuer,
        "aud": settings.jwt_audience,
        "sub": str(claims.player_id),
        "sid": str(claims.session_id),
        "iat": now,
        "exp": now + timedelta(seconds=settings.access_token_seconds),
    }
    return jwt.encode(payload, secret, algorithm=_ALGORITHM, headers={"kid": kid})


def read_access_token(settings: Settings, token: str, now: datetime) -> AccessClaims:
    try:
        secret = settings.signing_keys[jwt.get_unverified_header(token)["kid"]]
        payload = jwt.decode(
            token,
            secret,
            algorithms=[_ALGORITHM],
            issuer=settings.jwt_issuer,
            audience=settings.jwt_audience,
            # Expiry is checked below against the injected clock.
            options={
                "require": ["exp", "iat", "iss", "aud", "sub", "sid"],
                "verify_exp": False,
                "verify_iat": False,
            },
        )
        if now >= datetime.fromtimestamp(payload["exp"], UTC):
            raise InvalidTokenError
        return AccessClaims(uuid.UUID(payload["sub"]), uuid.UUID(payload["sid"]))
    except (jwt.PyJWTError, KeyError, TypeError, ValueError) as error:
        raise InvalidTokenError from error
