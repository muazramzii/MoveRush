"""Earned progression. None of it changes how a ranked run plays."""

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    String,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class PlayerProgress(Base):
    __tablename__ = "player_progress"
    __table_args__ = (CheckConstraint("xp >= 0", name="xp_not_negative"),)

    player_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("players.id", ondelete="CASCADE"), primary_key=True
    )
    xp: Mapped[int] = mapped_column(BigInteger)
    # Grows with every change, so a client can tell which of two copies is newer.
    version: Mapped[int]
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class WalletEntry(Base):
    """The wallet is the sum of these rows. The unique key makes every payout happen once."""

    __tablename__ = "wallet_ledger"
    __table_args__ = (
        UniqueConstraint("player_id", "reason", "source_event_id"),
        CheckConstraint("delta <> 0", name="delta_not_zero"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    player_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("players.id", ondelete="CASCADE"))
    reason: Mapped[str] = mapped_column(String(16))
    source_event_id: Mapped[str] = mapped_column(String(80))
    delta: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Cosmetic(Base):
    __tablename__ = "cosmetics"
    __table_args__ = (
        CheckConstraint("category IN ('outfit', 'trail')", name="category"),
        CheckConstraint("rarity IN ('common', 'rare')", name="rarity"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    category: Mapped[str] = mapped_column(String(16))
    rarity: Mapped[str] = mapped_column(String(16))
    starter: Mapped[bool]
    enabled: Mapped[bool]


class InventoryItem(Base):
    __tablename__ = "player_inventory"

    player_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("players.id", ondelete="CASCADE"), primary_key=True
    )
    cosmetic_id: Mapped[str] = mapped_column(ForeignKey("cosmetics.id"), primary_key=True)
    source: Mapped[str] = mapped_column(String(80))
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class EquippedItem(Base):
    """The composite key into the inventory makes it impossible to wear something not owned."""

    __tablename__ = "equipped_items"
    __table_args__ = (
        ForeignKeyConstraint(
            ["player_id", "cosmetic_id"],
            ["player_inventory.player_id", "player_inventory.cosmetic_id"],
            ondelete="CASCADE",
        ),
    )

    player_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    slot: Mapped[str] = mapped_column(String(16), primary_key=True)
    cosmetic_id: Mapped[str] = mapped_column(String(32))


class Mission(Base):
    __tablename__ = "missions"
    __table_args__ = (
        CheckConstraint("metric IN ('runs', 'coins', 'days')", name="metric"),
        CheckConstraint("target > 0 AND reward_coins > 0", name="positive"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    metric: Mapped[str] = mapped_column(String(16))
    target: Mapped[int]
    reward_coins: Mapped[int]
    reward_cosmetic_id: Mapped[str | None] = mapped_column(ForeignKey("cosmetics.id"))
    enabled: Mapped[bool]


class MissionProgress(Base):
    __tablename__ = "mission_progress"

    player_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("players.id", ondelete="CASCADE"), primary_key=True
    )
    mission_id: Mapped[str] = mapped_column(ForeignKey("missions.id"), primary_key=True)
    season_id: Mapped[str] = mapped_column(ForeignKey("seasons.id"), primary_key=True)
    progress: Mapped[int]
    claimed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
