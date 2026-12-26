"""Coin Sprint ruleset 2: the first hit ends the run.

Revision ID: 0004
Revises: 0003
"""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    rules = sa.table(
        "challenge_rules",
        sa.column("ruleset_id", sa.String),
        sa.column("version", sa.Integer),
        sa.column("duration_ms", sa.Integer),
        sa.column("tick_rate", sa.Integer),
        sa.column("generator", sa.String),
        sa.column("score_method", sa.String),
        sa.column("enabled", sa.Boolean),
    )
    # Results of ruleset 1 stay on their own board, but nobody can start such a run any more.
    op.execute(
        rules.update()
        .where(rules.c.ruleset_id == "coin_sprint", rules.c.version == 1)
        .values(enabled=False)
    )
    op.bulk_insert(
        rules,
        [
            {
                "ruleset_id": "coin_sprint",
                "version": 2,
                "duration_ms": 120_000,
                "tick_rate": 50,
                "generator": "splitmix64",
                "score_method": "coins",
                "enabled": True,
            }
        ],
    )


def downgrade() -> None:
    # Refused by the foreign keys while results of ruleset 2 exist, so no result can get lost.
    op.execute("DELETE FROM challenge_rules WHERE ruleset_id = 'coin_sprint' AND version = 2")
    op.execute("UPDATE challenge_rules SET enabled = true WHERE ruleset_id = 'coin_sprint'")
