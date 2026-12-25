import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter
from pydantic import Field
from sqlalchemy.exc import IntegrityError

from app.db import SessionDep
from app.deps import IdentityDep
from app.errors import ApiError
from app.models import Player
from app.names import display_name_key
from app.routers.auth import DisplayName
from app.schemas import Payload, View
from app.services.accounts import name_conflict

router = APIRouter(prefix="/me", tags=["me"])


class Profile(View):
    id: uuid.UUID
    display_name: str
    country: str | None
    on_leaderboard: bool
    created_at: datetime


class ProfileChange(Payload):
    display_name: DisplayName | None = None
    country: Annotated[str, Field(pattern=r"^[A-Z]{2}$")] | None = None
    on_leaderboard: bool | None = None


@router.get("")
def read_profile(identity: IdentityDep) -> Profile:
    return Profile.model_validate(identity.player)


@router.patch("")
def change_profile(body: ProfileChange, identity: IdentityDep, db: SessionDep) -> Profile:
    player: Player = identity.player
    if not body.model_fields_set:
        raise ApiError(400, "nothing_to_change", "No field was given.")

    if body.display_name is not None:
        player.display_name = body.display_name
        player.display_name_key = display_name_key(body.display_name)
    if "country" in body.model_fields_set:
        player.country = body.country
    if body.on_leaderboard is not None:
        player.on_leaderboard = body.on_leaderboard

    try:
        db.flush()
    except IntegrityError as error:
        raise name_conflict(error) from error
    return Profile.model_validate(player)
