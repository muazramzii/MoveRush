"""Weekly challenges, run tickets and results."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

_TIME = sa.DateTime(timezone=True)
_DIVISION = "division IN ('motion', 'motion_assisted', 'keyboard')"


def upgrade() -> None:
    rules = op.create_table(
        "challenge_rules",
        sa.Column("ruleset_id", sa.String(32), nullable=False),
        sa.Column("version", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("duration_ms", sa.Integer(), nullable=False),
        sa.Column("tick_rate", sa.Integer(), nullable=False),
        sa.Column("generator", sa.String(32), nullable=False),
        sa.Column("score_method", sa.String(32), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint("ruleset_id", "version", name="pk_challenge_rules"),
    )
    op.bulk_insert(
        rules,
        [
            {
                "ruleset_id": "coin_sprint",
                "version": 1,
                "duration_ms": 120_000,
                "tick_rate": 50,
                "generator": "splitmix64",
                "score_method": "coins",
                "enabled": True,
            }
        ],
    )
    op.create_table(
        "seasons",
        sa.Column("id", sa.String(16), nullable=False),
        sa.Column("starts_at", _TIME, nullable=False),
        sa.Column("ends_at", _TIME, nullable=False),
        sa.CheckConstraint("ends_at > starts_at", name="ck_seasons_period"),
        sa.PrimaryKeyConstraint("id", name="pk_seasons"),
        sa.UniqueConstraint("starts_at", name="uq_seasons_starts_at"),
    )
    op.create_table(
        "challenges",
        sa.Column("id", sa.String(48), nullable=False),
        sa.Column("season_id", sa.String(16), nullable=False),
        sa.Column("ruleset_id", sa.String(32), nullable=False),
        sa.Column("ruleset_version", sa.Integer(), nullable=False),
        sa.Column("world_id", sa.String(32), nullable=False),
        sa.Column("seed", sa.BigInteger(), nullable=False),
        sa.CheckConstraint("seed BETWEEN 0 AND 4294967295", name="ck_challenges_seed_range"),
        sa.ForeignKeyConstraint(
            ["ruleset_id", "ruleset_version"],
            ["challenge_rules.ruleset_id", "challenge_rules.version"],
            name="fk_challenges_ruleset_id_ruleset_version_challenge_rules",
        ),
        sa.ForeignKeyConstraint(
            ["season_id"], ["seasons.id"], name="fk_challenges_season_id_seasons"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_challenges"),
        sa.UniqueConstraint(
            "season_id",
            "ruleset_id",
            "ruleset_version",
            name="uq_challenges_season_id_ruleset_id_ruleset_version",
        ),
    )
    op.create_table(
        "run_sessions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("player_id", sa.Uuid(), nullable=False),
        sa.Column("challenge_id", sa.String(48), nullable=False),
        sa.Column("division", sa.String(16), nullable=False),
        sa.Column("ticket_hash", sa.LargeBinary(32), nullable=False),
        sa.Column("client_build", sa.String(32), nullable=False),
        sa.Column("issued_at", _TIME, nullable=False),
        sa.Column("expires_at", _TIME, nullable=False),
        sa.CheckConstraint(_DIVISION, name="ck_run_sessions_division"),
        sa.ForeignKeyConstraint(
            ["challenge_id"], ["challenges.id"], name="fk_run_sessions_challenge_id_challenges"
        ),
        sa.ForeignKeyConstraint(
            ["player_id"],
            ["players.id"],
            name="fk_run_sessions_player_id_players",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_run_sessions"),
    )
    op.create_index(
        "ix_run_sessions_player_id_issued_at", "run_sessions", ["player_id", "issued_at"]
    )
    op.create_table(
        "run_results",
        sa.Column("run_id", sa.Uuid(), nullable=False),
        sa.Column("player_id", sa.Uuid(), nullable=False),
        sa.Column("challenge_id", sa.String(48), nullable=False),
        sa.Column("division", sa.String(16), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("reason", sa.String(32), nullable=True),
        sa.Column("coins", sa.Integer(), nullable=False),
        sa.Column("cleared", sa.Integer(), nullable=False),
        sa.Column("hits", sa.Integer(), nullable=False),
        sa.Column("best_combo", sa.Integer(), nullable=False),
        sa.Column("distance_mm", sa.Integer(), nullable=False),
        sa.Column("score", sa.Integer(), nullable=False),
        sa.Column("trace_digest", sa.LargeBinary(32), nullable=False),
        sa.Column("accepted_at", _TIME, nullable=False),
        sa.CheckConstraint(_DIVISION, name="ck_run_results_division"),
        sa.CheckConstraint(
            "status IN ('accepted', 'unranked', 'rejected')", name="ck_run_results_status"
        ),
        sa.CheckConstraint(
            "coins >= 0 AND cleared >= 0 AND distance_mm >= 0", name="ck_run_results_not_negative"
        ),
        sa.ForeignKeyConstraint(
            ["challenge_id"], ["challenges.id"], name="fk_run_results_challenge_id_challenges"
        ),
        sa.ForeignKeyConstraint(
            ["player_id"],
            ["players.id"],
            name="fk_run_results_player_id_players",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["run_id"],
            ["run_sessions.id"],
            name="fk_run_results_run_id_run_sessions",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("run_id", name="pk_run_results"),
    )
    op.create_index(
        "ix_run_results_board",
        "run_results",
        [
            "challenge_id",
            "division",
            sa.text("coins DESC"),
            sa.text("cleared DESC"),
            "accepted_at",
            "player_id",
        ],
        postgresql_where=sa.text("status = 'accepted'"),
    )
    op.create_index(
        "ix_run_results_player_id_accepted_at", "run_results", ["player_id", "accepted_at"]
    )


def downgrade() -> None:
    op.drop_table("run_results")
    op.drop_table("run_sessions")
    op.drop_table("challenges")
    op.drop_table("seasons")
    op.drop_table("challenge_rules")
