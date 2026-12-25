"""Alembic entry point. The database address comes from the same settings as the service."""

import os

from alembic import context
from sqlalchemy import create_engine, pool

import app.models  # noqa: F401
from app.db import Base

url = os.environ["MOVERUSH_DATABASE_URL"]

if context.is_offline_mode():
    context.configure(url=url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = create_engine(url, poolclass=pool.NullPool)
    with engine.connect() as connection:
        context.configure(
            connection=connection, target_metadata=Base.metadata, compare_server_default=True
        )
        with context.begin_transaction():
            # Two deployments starting together must not migrate at the same time.
            context.execute("SELECT pg_advisory_xact_lock(6212025)")
            context.run_migrations()
