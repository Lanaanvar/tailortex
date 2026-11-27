import pytest

from app.services import google_auth
from app.services.google_auth import (
    AccountNotAllowedError,
    AuthenticationError,
    verify_google_identity,
)

CLIENT_ID = "test-client.apps.googleusercontent.com"
ALLOWED_EMAIL = "owner@example.com"


def test_authorized_google_identity(monkeypatch):
    def fake_verify(*args, **kwargs):
        assert kwargs["audience"] == CLIENT_ID
        return {
            "sub": "google-user-123",
            "email": "owner@example.com",
            "email_verified": True,
            "name": "Test Owner",
        }

    monkeypatch.setattr(
        google_auth.id_token,
        "verify_oauth2_token",
        fake_verify,
    )

    user = verify_google_identity(
        "test-credential",
        CLIENT_ID,
        ALLOWED_EMAIL,
    )

    assert user.google_subject == "google-user-123"
    assert user.email == ALLOWED_EMAIL


def test_unauthorized_google_account(monkeypatch):
    monkeypatch.setattr(
        google_auth.id_token,
        "verify_oauth2_token",
        lambda *args, **kwargs: {
            "sub": "different-user",
            "email": "someone@example.com",
            "email_verified": True,
        },
    )

    with pytest.raises(AccountNotAllowedError):
        verify_google_identity(
            "test-credential",
            CLIENT_ID,
            ALLOWED_EMAIL,
        )


def test_unverified_email_is_rejected(monkeypatch):
    monkeypatch.setattr(
        google_auth.id_token,
        "verify_oauth2_token",
        lambda *args, **kwargs: {
            "sub": "google-user-123",
            "email": ALLOWED_EMAIL,
            "email_verified": False,
        },
    )

    with pytest.raises(AuthenticationError):
        verify_google_identity(
            "test-credential",
            CLIENT_ID,
            ALLOWED_EMAIL,
        )


def test_invalid_token_is_rejected(monkeypatch):
    def fake_verify(*args, **kwargs):
        raise ValueError("Invalid token")

    monkeypatch.setattr(
        google_auth.id_token,
        "verify_oauth2_token",
        fake_verify,
    )

    with pytest.raises(AuthenticationError):
        verify_google_identity(
            "invalid-credential",
            CLIENT_ID,
            ALLOWED_EMAIL,
        )


def test_missing_configuration_is_rejected():
    with pytest.raises(AuthenticationError):
        verify_google_identity(
            "test-credential",
            "",
            ALLOWED_EMAIL,
        )
