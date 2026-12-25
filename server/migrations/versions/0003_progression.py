"""Experience, wallet, cosmetics and weekly missions."""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

_TIME = sa.DateTime(timezone=True)


def _player_key(table: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint(
        ["player_id"], ["players.id"], name=f"fk_{table}_player_id_players", ondelete="CASCADE"
    )


def upgrade() -> None:
    op.create_table(
        "player_progress",
        sa.Column("player_id", sa.Uuid(), nullable=False),
        sa.Column("xp", sa.BigInteger(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("updated_at", _TIME, nullable=False),
        sa.CheckConstraint("xp >= 0", name="ck_player_progress_xp_not_negative"),
        _player_key("player_progress"),
        sa.PrimaryKeyConstraint("player_id", name="pk_player_progress"),
    )
    op.create_table(
        "wallet_ledger",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("player_id", sa.Uuid(), nullable=False),
        sa.Column("reason", sa.String(16), nullable=False),
        sa.Column("source_event_id", sa.String(80), nullable=False),
        sa.Column("delta", sa.Integer(), nullable=False),
        sa.Column("created_at", _TIME, nullable=False),
        sa.CheckConstraint("delta <> 0", name="ck_wallet_ledger_delta_not_zero"),
        _player_key("wallet_ledger"),
        sa.PrimaryKeyConstraint("id", name="pk_wallet_ledger"),
        sa.UniqueConstraint(
            "player_id",
            "reason",
            "source_event_id",
            name="uq_wallet_ledger_player_id_reason_source_event_id",
        ),
    )
    cosmetics = op.create_table(
        "cosmetics",
        sa.Column("id", sa.String(32), nullable=False),
        sa.Column("category", sa.String(16), nullable=False),
        sa.Column("rarity", sa.String(16), nullable=False),
        sa.Column("starter", sa.Boolean(), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False),
        sa.CheckConstraint("category IN ('outfit', 'trail')", name="ck_cosmetics_category"),
        sa.CheckConstraint("rarity IN ('common', 'rare')", name="ck_cosmetics_rarity"),
        sa.PrimaryKeyConstraint("id", name="pk_cosmetics"),
    )
    op.create_table(
        "player_inventory",
        sa.Column("player_id", sa.Uuid(), nullable=False),
        sa.Column("cosmetic_id", sa.String(32), nullable=False),
        sa.Column("source", sa.String(80), nullable=False),
        sa.Column("granted_at", _TIME, nullable=False),
        _player_key("player_inventory"),
        sa.ForeignKeyConstraint(
            ["cosmetic_id"], ["cosmetics.id"], name="fk_player_inventory_cosmetic_id_cosmetics"
        ),
        sa.PrimaryKeyConstraint("player_id", "cosmetic_id", name="pk_player_inventory"),
    )
    op.create_table(
        "equipped_items",
        sa.Column("player_id", sa.Uuid(), nullable=False),
        sa.Column("slot", sa.String(16), nullable=False),
        sa.Column("cosmetic_id", sa.String(32), nullable=False),
        sa.ForeignKeyConstraint(
            ["player_id", "cosmetic_id"],
            ["player_inventory.player_id", "player_inventory.cosmetic_id"],
            name="fk_equipped_items_player_id_cosmetic_id_player_inventory",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("player_id", "slot", name="pk_equipped_items"),
    )
    missions = op.create_table(
        "missions",
        sa.Column("id", sa.String(32), nullable=False),
        sa.Column("metric", sa.String(16), nullable=False),
        sa.Column("target", sa.Integer(), nullable=False),
        sa.Column("reward_coins", sa.Integer(), nullable=False),
        sa.Column("reward_cosmetic_id", sa.String(32), nullable=True),
        sa.Column("enabled", sa.Boolean(), nullable=False),
        sa.CheckConstraint("metric IN ('runs', 'coins', 'days')", name="ck_missions_metric"),
        sa.CheckConstraint("target > 0 AND reward_coins > 0", name="ck_missions_positive"),
        sa.ForeignKeyConstraint(
            ["reward_cosmetic_id"],
            ["cosmetics.id"],
            name="fk_missions_reward_cosmetic_id_cosmetics",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_missions"),
    )
    op.create_table(
        "mission_progress",
        sa.Column("player_id", sa.Uuid(), nullable=False),
        sa.Column("mission_id", sa.String(32), nullable=False),
        sa.Column("season_id", sa.String(16), nullable=False),
        sa.Column("progress", sa.Integer(), nullable=False),
        sa.Column("claimed_at", _TIME, nullable=True),
        _player_key("mission_progress"),
        sa.ForeignKeyConstraint(
            ["mission_id"], ["missions.id"], name="fk_mission_progress_mission_id_missions"
        ),
        sa.ForeignKeyConstraint(
            ["season_id"], ["seasons.id"], name="fk_mission_progress_season_id_seasons"
        ),
        sa.PrimaryKeyConstraint("player_id", "mission_id", "season_id", name="pk_mission_progress"),
    )

    def cosmetic(key: str, category: str, rarity: str, starter: bool) -> dict[str, object]:
        return {
            "id": key,
            "category": category,
            "rarity": rarity,
            "starter": starter,
            "enabled": True,
        }

    def mission(
        key: str, metric: str, target: int, coins: int, item: str | None
    ) -> dict[str, object]:
        return {
            "id": key,
            "metric": metric,
            "target": target,
            "reward_coins": coins,
            "reward_cosmetic_id": item,
            "enabled": True,
        }

    op.bulk_insert(
        cosmetics,
        [
            cosmetic("outfit_neo_runner", "outfit", "common", True),
            cosmetic("trail_spark", "trail", "common", True),
            cosmetic("trail_aurora", "trail", "rare", False),
        ],
    )
    op.bulk_insert(
        missions,
        [
            mission("first_run", "runs", 1, 50, None),
            mission("collector", "coins", 500, 75, None),
            # Three days out of seven, in any order. Missing a day never costs anything.
            mission("three_days", "days", 3, 100, "trail_aurora"),
        ],
    )
    # Accounts that existed before this version get the same starting items as new ones.
    op.execute(
        "INSERT INTO player_inventory (player_id, cosmetic_id, source, granted_at) "
        "SELECT p.id, c.id, 'starter', now() FROM players p CROSS JOIN cosmetics c WHERE c.starter"
    )


def downgrade() -> None:
    for table in (
        "mission_progress",
        "missions",
        "equipped_items",
        "player_inventory",
        "cosmetics",
        "wallet_ledger",
        "player_progress",
    ):
        op.drop_table(table)
