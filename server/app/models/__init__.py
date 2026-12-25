"""Importing this package registers every table with the metadata."""

from app.models.players import AuthSession, LocalCredential, Player, RefreshToken
from app.models.runs import Challenge, ChallengeRules, RunResult, RunSession, Season

__all__ = [
    "AuthSession",
    "Challenge",
    "ChallengeRules",
    "LocalCredential",
    "Player",
    "RefreshToken",
    "RunResult",
    "RunSession",
    "Season",
]
