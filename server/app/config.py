"""Settings read from the environment. Nothing secret has a default."""

from functools import lru_cache

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_MIN_KEY_LENGTH = 32


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="MOVERUSH_", extra="ignore")

    database_url: SecretStr
    # "kid:secret" pairs separated by commas. The first signs; the others still verify, which is
    # how a key is rotated without signing everyone out.
    jwt_keys: SecretStr
    jwt_issuer: str = "moverush"
    jwt_audience: str = "moverush-game"
    access_token_seconds: int = Field(default=900, ge=60, le=3600)
    refresh_token_days: int = Field(default=30, ge=1, le=90)

    run_ticket_seconds: int = Field(default=1800, ge=180, le=7200)
    max_body_bytes: int = Field(default=262_144, ge=16_384, le=1_048_576)
    rewarded_coins_per_day: int = Field(default=150, ge=0, le=1000)

    auth_attempts_per_minute: int = Field(default=10, ge=1)
    run_starts_per_minute: int = Field(default=6, ge=1)
    account_requests_per_minute: int = Field(default=120, ge=1)
    public_reads_per_minute: int = Field(default=120, ge=1)
    expose_docs: bool = False

    @field_validator("jwt_keys")
    @classmethod
    def _check_keys(cls, value: SecretStr) -> SecretStr:
        parse_keys(value.get_secret_value())
        return value

    @property
    def signing_keys(self) -> dict[str, str]:
        return parse_keys(self.jwt_keys.get_secret_value())


def parse_keys(text: str) -> dict[str, str]:
    keys: dict[str, str] = {}
    for pair in text.split(","):
        kid, separator, secret = pair.strip().partition(":")
        if not separator or not kid or len(secret) < _MIN_KEY_LENGTH:
            raise ValueError(
                f"JWT keys must be 'kid:secret' with at least {_MIN_KEY_LENGTH} characters."
            )
        if kid in keys:
            raise ValueError("JWT key identifiers must be unique.")
        keys[kid] = secret
    return keys


@lru_cache
def get_settings() -> Settings:
    return Settings()
