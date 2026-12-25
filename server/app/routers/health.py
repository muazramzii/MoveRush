from fastapi import APIRouter
from sqlalchemy import text

from app.db import SessionDep

router = APIRouter(prefix="/health", tags=["health"])


@router.get("/live")
def live() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/ready")
def ready(db: SessionDep) -> dict[str, str]:
    db.execute(text("SELECT 1 FROM players LIMIT 1"))
    return {"status": "ok", "database": "ok"}
