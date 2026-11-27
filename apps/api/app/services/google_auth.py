from dataclasses import dataclass

from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request
from google.oauth2 import id_token


@dataclass(frozen=True)
class VerifiedGoogleUser:
    google_subject: str
    email: str
    name: str


class AuthenticationError(Exception):
    pass


class AccountNotAllowedError(Exception):
    pass


def verify_google_identity(
    credential: str,
    client_id: str,
    allowed_email: str,
) -> VerifiedGoogleUser:
    if not credential or not client_id or not allowed_email:
        raise AuthenticationError("Authentication is not configured correctly.")

    try:
        claims = id_token.verify_oauth2_token(
            credential,
            Request(),
            audience=client_id,
        )
    except (ValueError, GoogleAuthError) as exc:
        raise AuthenticationError("Invalid Google identity token.") from exc

    if claims.get("email_verified") is not True:
        raise AuthenticationError("Google email address is not verified.")

    subject = claims.get("sub")
    email = claims.get("email")

    if (
        not isinstance(subject, str)
        or not subject
        or not isinstance(email, str)
        or not email
    ):
        raise AuthenticationError("Required identity claims are missing.")

    if email.casefold() != allowed_email.casefold():
        raise AccountNotAllowedError("This account is not authorized.")

    return VerifiedGoogleUser(
        google_subject=subject,
        email=email,
        name=str(claims.get("name") or ""),
    )
