"""Importing this package registers every table with the metadata."""

from app.models.players import AuthSession, LocalCredential, Player, RefreshToken
from app.models.progression import (
    Cosmetic,
    EquippedItem,
    InventoryItem,
    Mission,
    MissionProgress,
    PlayerProgress,
    WalletEntry,
)
from app.models.runs import Challenge, ChallengeRules, RunResult, RunSession, Season

__all__ = [
    "AuthSession",
    "Challenge",
    "ChallengeRules",
    "Cosmetic",
    "EquippedItem",
    "InventoryItem",
    "LocalCredential",
    "Mission",
    "MissionProgress",
    "Player",
    "PlayerProgress",
    "RefreshToken",
    "RunResult",
    "RunSession",
    "Season",
    "WalletEntry",
]
