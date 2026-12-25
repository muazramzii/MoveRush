"""Engine, sessions and the declarative base."""

from collections.abc import Iterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Engine, MetaData, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

NAMING = {
    "ix": "ix_%(table_name)s_%(column_0_N_name)s",
    "uq": "uq_%(table_name)s_%(column_0_N_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_N_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING)


def build_engine(url: str) -> Engine:
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=10,
        # Keeps names and password hashes out of error messages, which end up in logs.
        hide_parameters=True,
        connect_args={
            "connect_timeout": 5,
            "options": "-c timezone=UTC -c statement_timeout=10000",
        },
    )


def get_session(request: Request) -> Iterator[Session]:
    """Commits when the endpoint returns and rolls back when it raises."""
    factory: sessionmaker[Session] = request.app.state.sessions
    with factory() as session:
        yield session
        session.commit()


# Function scope commits before the response is sent, so a client never sees a success that was
# then lost.
SessionDep = Annotated[Session, Depends(get_session, scope="function")]
