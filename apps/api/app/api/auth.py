from typing import Annotated

from fastapi import (
    APIRouter,
    Cookie,
    Depends,
    Header,
    HTTPException,
    Response,
    status,
)
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.models.entities import User
from app.services.google_auth import (
    AccountNotAllowedError,
    AuthenticationError,
    verify_google_identity,
)
from app.services.sessions import (
    SESSION_COOKIE_NAME,
    SESSION_DURATION,
    create_session,
    get_session_user,
    revoke_session,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

Database = Annotated[Session, Depends(get_db)]
Configuration = Annotated[Settings, Depends(get_settings)]


class GoogleLoginRequest(BaseModel):
    credential: str = Field(min_length=1)


class AuthenticatedUser(BaseModel):
    id: str
    email: str


def trusted_origin(
    settings: Configuration,
    origin: Annotated[str | None, Header()] = None,
) -> None:
    if origin != settings.frontend_origin:
        raise HTTPException(
            status_code=403,
            detail="Untrusted request origin.",
        )


TrustedOrigin = Annotated[None, Depends(trusted_origin)]


def current_user(
    db: Database,
    tailortex_session: Annotated[
        str | None,
        Cookie(),
    ] = None,
) -> User:
    user = get_session_user(db, tailortex_session)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    return user


CurrentUser = Annotated[User, Depends(current_user)]


@router.post(
    "/google",
    response_model=AuthenticatedUser,
)
def google_login(
    payload: GoogleLoginRequest,
    response: Response,
    db: Database,
    settings: Configuration,
    _: TrustedOrigin,
):
    try:
        identity = verify_google_identity(
            payload.credential,
            settings.google_client_id or "",
            settings.authorized_google_email or "",
        )
    except AccountNotAllowedError:
        raise HTTPException(
            status_code=403,
            detail="Account not authorized.",
        )
    except AuthenticationError:
        raise HTTPException(
            status_code=401,
            detail="Invalid Google credentials.",
        )

    user = db.scalar(select(User).where(User.google_subject == identity.google_subject))

    if user is None:
        user = User(
            google_subject=identity.google_subject,
            email=identity.email,
        )
        db.add(user)
        db.flush()
    else:
        user.email = identity.email

    token = create_session(db, user)
    db.commit()

    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=int(SESSION_DURATION.total_seconds()),
        httponly=True,
        secure=settings.session_cookie_secure,
        samesite="lax",
        path="/",
    )

    return AuthenticatedUser(
        id=user.id,
        email=user.email,
    )


@router.get("/me", response_model=AuthenticatedUser)
def get_me(user: CurrentUser):
    return AuthenticatedUser(
        id=user.id,
        email=user.email,
    )


@router.post("/logout")
def logout(
    response: Response,
    db: Database,
    settings: Configuration,
    _: TrustedOrigin,
    tailortex_session: Annotated[
        str | None,
        Cookie(),
    ] = None,
):
    revoke_session(db, tailortex_session)
    db.commit()

    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/",
        secure=settings.session_cookie_secure,
        httponly=True,
        samesite="lax",
    )

    return {"message": "Signed out successfully."}
