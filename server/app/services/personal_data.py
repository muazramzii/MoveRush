"""Everything stored about one player, for export and deletion."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import inspect, select
from sqlalchemy.orm import Session

from app.db import Base
from app.models import (
    AuthSession,
    EquippedItem,
    InventoryItem,
    LocalCredential,
    MissionProgress,
    Player,
    PlayerProgress,
    RunResult,
    RunSession,
    WalletEntry,
)

_OWNED: tuple[type[Base], ...] = (
    LocalCredential,
    AuthSession,
    RunSession,
    RunResult,
    PlayerProgress,
    WalletEntry,
    InventoryItem,
    EquippedItem,
    MissionProgress,
)
# Proofs of identity, not information about the player. Handing them out would only add risk.
_SECRET = {"password_hash", "ticket_hash", "trace_digest"}


def export(db: Session, player: Player) -> dict[str, Any]:
    data: dict[str, Any] = {"player": _row(player)}
    for model in _OWNED:
        query = select(model).where(inspect(model).columns["player_id"] == player.id)
        data[model.__tablename__] = [_row(row) for row in db.scalars(query)]
    return data


def delete(db: Session, player: Player) -> None:
    """Every table with player data cascades from this row, so one delete removes all of it."""
    db.delete(player)
    db.flush()


def _row(row: Base) -> dict[str, Any]:
    values = {}
    for column in inspect(type(row)).columns:
        value = getattr(row, column.key)
        if column.key in _SECRET:
            continue
        values[column.key] = str(value) if isinstance(value, uuid.UUID | datetime) else value
    return values
