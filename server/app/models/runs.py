"""Weekly challenges, run tickets and verified results."""

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    LargeBinary,
    String,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base

DIVISIONS = ("motion", "motion_assisted", "keyboard")
_DIVISION_CHECK = "division IN ('motion', 'motion_assisted', 'keyboard')"


class ChallengeRules(Base):
    """One row per released ruleset. The behaviour itself lives in ``app.simulation``."""

    __tablename__ = "challenge_rules"

    ruleset_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    version: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    duration_ms: Mapped[int]
    tick_rate: Mapped[int]
    generator: Mapped[str] = mapped_column(String(32))
    score_method: Mapped[str] = mapped_column(String(32))
    enabled: Mapped[bool]


class Season(Base):
    """A ranked week. Past weeks are kept; nothing is reset."""

    __tablename__ = "seasons"
    __table_args__ = (CheckConstraint("ends_at > starts_at", name="period"),)

    id: Mapped[str] = mapped_column(String(16), primary_key=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), unique=True)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Challenge(Base):
    __tablename__ = "challenges"
    __table_args__ = (
        ForeignKeyConstraint(
            ["ruleset_id", "ruleset_version"],
            ["challenge_rules.ruleset_id", "challenge_rules.version"],
        ),
        UniqueConstraint("season_id", "ruleset_id", "ruleset_version"),
        CheckConstraint("seed BETWEEN 0 AND 4294967295", name="seed_range"),
    )

    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    season_id: Mapped[str] = mapped_column(ForeignKey("seasons.id"))
    ruleset_id: Mapped[str] = mapped_column(String(32))
    ruleset_version: Mapped[int]
    world_id: Mapped[str] = mapped_column(String(32))
    seed: Mapped[int] = mapped_column(BigInteger)


class RunSession(Base):
    """A ticket for one ranked attempt. Only the hash of its secret is kept."""

    __tablename__ = "run_sessions"
    __table_args__ = (
        CheckConstraint(_DIVISION_CHECK, name="division"),
        Index("ix_run_sessions_player_id_issued_at", "player_id", "issued_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    player_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("players.id", ondelete="CASCADE"))
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"))
    division: Mapped[str] = mapped_column(String(16))
    ticket_hash: Mapped[bytes] = mapped_column(LargeBinary(32))
    client_build: Mapped[str] = mapped_column(String(32))
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class RunResult(Base):
    """What the server counted. The player's own total is never stored as a result."""

    __tablename__ = "run_results"
    __table_args__ = (
        CheckConstraint(_DIVISION_CHECK, name="division"),
        CheckConstraint("status IN ('accepted', 'unranked', 'rejected')", name="status"),
        CheckConstraint("coins >= 0 AND cleared >= 0 AND distance_mm >= 0", name="not_negative"),
        Index(
            "ix_run_results_board",
            "challenge_id",
            "division",
            text("coins DESC"),
            text("cleared DESC"),
            "accepted_at",
            "player_id",
            postgresql_where=text("status = 'accepted'"),
        ),
        Index("ix_run_results_player_id_accepted_at", "player_id", "accepted_at"),
    )

    run_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("run_sessions.id", ondelete="CASCADE"), primary_key=True
    )
    player_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("players.id", ondelete="CASCADE"))
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id"))
    division: Mapped[str] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(16))
    reason: Mapped[str | None] = mapped_column(String(32))
    coins: Mapped[int]
    cleared: Mapped[int]
    hits: Mapped[int]
    best_combo: Mapped[int]
    distance_mm: Mapped[int]
    score: Mapped[int]
    trace_digest: Mapped[bytes] = mapped_column(LargeBinary(32))
    accepted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
