from datetime import datetime, timedelta, timezone

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.models import Base
from app.models.entities import AuthSession, User
from app.services.sessions import (
    create_session,
    get_session_user,
    hash_session_token,
    revoke_session,
)


def make_test_engine():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    return engine


def test_session_creation_and_lookup():
    engine = make_test_engine()

    try:
        with Session(engine) as db:
            user = User(
                google_subject="google-123",
                email="owner@example.com",
            )

            db.add(user)
            db.flush()

            token = create_session(db, user)
            db.commit()

            stored = db.scalar(select(AuthSession))

            assert stored is not None
            assert stored.token_hash == hash_session_token(token)
            assert stored.token_hash != token

            authenticated_user = get_session_user(db, token)

            assert authenticated_user is not None
            assert authenticated_user.id == user.id
    finally:
        engine.dispose()


def test_session_revocation():
    engine = make_test_engine()

    try:
        with Session(engine) as db:
            user = User(
                google_subject="google-456",
                email="owner@example.com",
            )

            db.add(user)
            db.flush()

            token = create_session(db, user)
            db.commit()

            revoke_session(db, token)
            db.commit()

            assert get_session_user(db, token) is None
    finally:
        engine.dispose()


def test_expired_session_is_rejected():
    engine = make_test_engine()

    try:
        with Session(engine) as db:
            user = User(
                google_subject="google-789",
                email="owner@example.com",
            )

            db.add(user)
            db.flush()

            token = create_session(db, user)

            stored = db.scalar(select(AuthSession))

            assert stored is not None

            stored.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)

            db.commit()

            assert get_session_user(db, token) is None
    finally:
        engine.dispose()
