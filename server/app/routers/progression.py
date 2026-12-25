from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import Field
from sqlalchemy import select

from app.clock import NowDep
from app.db import SessionDep
from app.deps import IdentityDep
from app.models import Cosmetic, EquippedItem, InventoryItem, PlayerProgress
from app.schemas import Payload, View
from app.services import progression
from app.services.challenges import current_challenge

router = APIRouter(tags=["progression"])

Slot = Literal["outfit", "trail"]


class Progress(View):
    xp: int
    level: int
    next_level_xp: int
    wallet_coins: int
    version: int


class Item(View):
    cosmetic_id: str
    category: Slot
    rarity: str
    granted_at: datetime
    equipped: bool


class EquipmentChange(Payload):
    slot: Slot
    cosmetic_id: Annotated[str, Field(max_length=32)] | None


class MissionView(View):
    id: str
    season_id: str
    ends_at: datetime
    metric: Literal["runs", "coins", "days"]
    target: int
    progress: int
    reward_coins: int
    reward_cosmetic_id: str | None
    claimed: bool


@router.get("/me/progress")
def read_progress(identity: IdentityDep, db: SessionDep) -> Progress:
    stored = db.get(PlayerProgress, identity.player.id)
    xp = stored.xp if stored else 0
    level = progression.level_for(xp)
    return Progress(
        xp=xp,
        level=level,
        next_level_xp=level * level * progression.XP_PER_LEVEL_STEP,
        wallet_coins=progression.wallet_balance(db, identity.player.id),
        version=stored.version if stored else 0,
    )


@router.get("/me/inventory")
def read_inventory(identity: IdentityDep, db: SessionDep) -> list[Item]:
    rows = db.execute(
        select(Cosmetic, InventoryItem, EquippedItem)
        .join(InventoryItem, InventoryItem.cosmetic_id == Cosmetic.id)
        .outerjoin(
            EquippedItem,
            (EquippedItem.player_id == InventoryItem.player_id)
            & (EquippedItem.cosmetic_id == InventoryItem.cosmetic_id),
        )
        .where(InventoryItem.player_id == identity.player.id)
        .order_by(Cosmetic.category, Cosmetic.id)
    )
    return [
        Item.model_validate(
            {
                "cosmetic_id": cosmetic.id,
                "category": cosmetic.category,
                "rarity": cosmetic.rarity,
                "granted_at": owned.granted_at,
                "equipped": equipped is not None,
            }
        )
        for cosmetic, owned, equipped in rows
    ]


@router.post("/me/equipment")
def change_equipment(body: EquipmentChange, identity: IdentityDep, db: SessionDep) -> list[Item]:
    progression.equip(db, identity.player.id, body.slot, body.cosmetic_id)
    db.flush()
    return read_inventory(identity, db)


@router.get("/missions")
def read_missions(identity: IdentityDep, db: SessionDep, now: NowDep) -> list[MissionView]:
    current_challenge(db, now)
    return [
        MissionView.model_validate(state)
        for state in progression.list_missions(db, now, identity.player.id)
    ]


@router.post("/missions/{mission_id}/claim")
def claim(
    mission_id: str,
    identity: IdentityDep,
    db: SessionDep,
    now: NowDep,
    season_id: Annotated[str | None, Query(max_length=16)] = None,
) -> MissionView:
    season = season_id or current_challenge(db, now)[1].id
    return MissionView.model_validate(
        progression.claim_mission(db, now, identity.player.id, mission_id, season)
    )
