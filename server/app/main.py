"""Application factory. Start it with ``uvicorn --factory app.main:create_app``."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from sqlalchemy.orm import sessionmaker

from app.clock import Clock, system_clock
from app.config import Settings, get_settings
from app.db import build_engine
from app.errors import install_error_handlers
from app.middleware import RequestMiddleware, configure_logging
from app.rate_limit import RateLimiter
from app.routers import auth, health, leaderboards, me, progression, runs

API_VERSION = "0.1.0"


def create_app(settings: Settings | None = None, clock: Clock = system_clock) -> FastAPI:
    settings = settings or get_settings()
    configure_logging()
    engine = build_engine(settings.database_url.get_secret_value())

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        yield
        engine.dispose()

    app = FastAPI(
        title="MoveRush API",
        version=API_VERSION,
        lifespan=lifespan,
        openapi_url="/openapi.json" if settings.expose_docs else None,
        docs_url="/docs" if settings.expose_docs else None,
        redoc_url=None,
    )
    app.state.settings = settings
    app.state.clock = clock
    app.state.limiter = RateLimiter()
    app.state.sessions = sessionmaker(engine, expire_on_commit=False)

    install_error_handlers(app)
    app.add_middleware(RequestMiddleware, max_body_bytes=settings.max_body_bytes)
    app.include_router(health.router)

    api = APIRouter(prefix="/api/v1")
    for module in (auth, me, runs, leaderboards, progression):
        api.include_router(module.router)
    app.include_router(api)
    return app
