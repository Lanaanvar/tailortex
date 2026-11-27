import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.entities import AuthSession, User

SESSION_COOKIE_NAME = "tailortex_session"
SESSION_DURATION = timedelta(hours=24)


def hash_session_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def create_session(
    db: Session,
    user: User,
) -> str:
    token = secrets.token_urlsafe(32)

    session = AuthSession(
        user_id=user.id,
        token_hash=hash_session_token(token),
        expires_at=(datetime.now(timezone.utc) + SESSION_DURATION),
    )

    db.add(session)
    db.flush()

    return token


def get_session_user(
    db: Session,
    token: str | None,
) -> User | None:
    if not token:
        return None

    token_hash = hash_session_token(token)

    auth_session = db.scalar(
        select(AuthSession).where(AuthSession.token_hash == token_hash)
    )

    if auth_session is None:
        return None

    expires_at = auth_session.expires_at

    # PostgreSQL may return naive UTC datetimes
    # when the column does not specify timezone=True.
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at <= datetime.now(timezone.utc):
        return None

    return db.get(User, auth_session.user_id)


def revoke_session(
    db: Session,
    token: str | None,
) -> None:
    if not token:
        return

    auth_session = db.scalar(
        select(AuthSession).where(AuthSession.token_hash == hash_session_token(token))
    )

    if auth_session is not None:
        db.delete(auth_session)
