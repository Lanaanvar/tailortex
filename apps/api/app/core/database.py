from functools import lru_cache
from typing import Iterator

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings


@lru_cache
def get_session_factory() -> sessionmaker[Session]:
    settings = get_settings()

    connection_url = settings.database_url or settings.direct_database_url

    url = make_url(connection_url).set(drivername="postgresql+psycopg")

    engine = create_engine(
        url,
        pool_pre_ping=True,
        pool_size=2,
        max_overflow=2,
        connect_args={"connect_timeout": 10},
    )

    return sessionmaker(
        bind=engine,
        autoflush=False,
        expire_on_commit=False,
    )


def get_db() -> Iterator[Session]:
    factory = get_session_factory()

    with factory() as db:
        yield db
