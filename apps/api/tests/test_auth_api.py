from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.main import app
from app.models import Base
from app.services.google_auth import VerifiedGoogleUser


def test_authentication_lifecycle(monkeypatch):
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    Base.metadata.create_all(engine)

    factory = sessionmaker(bind=engine)

    def override_db():
        with factory() as db:
            yield db

    def override_settings():
        return Settings(
            direct_database_url="sqlite://",
            google_client_id="test-client",
            authorized_google_email="owner@example.com",
            frontend_origin="http://localhost:3000",
            session_cookie_secure=False,
        )

    def fake_verify(*args, **kwargs):
        return VerifiedGoogleUser(
            google_subject="google-test-123",
            email="owner@example.com",
            name="Test Owner",
        )

    monkeypatch.setattr(
        "app.api.auth.verify_google_identity",
        fake_verify,
    )

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_settings] = override_settings

    try:
        with TestClient(app) as client:
            # Initially unauthenticated
            response = client.get("/api/auth/me")
            assert response.status_code == 401

            response = client.get("/api/private/ping")
            assert response.status_code == 401


            # Requests without a session must be rejected.
            response = client.get("/api/private/ping")
            assert response.status_code == 401

            # A missing Origin must not authorize login.
            response = client.post(
                "/api/auth/google",
                json={"credential": "test-token"},
            )
            assert response.status_code == 403


            # Reject untrusted origins
            response = client.post(
                "/api/auth/google",
                json={"credential": "test-token"},
                headers={"Origin": "https://untrusted.example"},
            )
            assert response.status_code == 403

            # Accept the verified Google identity
            response = client.post(
                "/api/auth/google",
                json={"credential": "test-token"},
                headers={"Origin": "http://localhost:3000"},
            )

            assert response.status_code == 200
            assert response.json()["email"] == "owner@example.com"

            cookie = response.headers["set-cookie"].lower()
            assert "httponly" in cookie
            assert "samesite=lax" in cookie

            # Session now authenticates requests
            response = client.get("/api/auth/me")
            assert response.status_code == 200

            response = client.get("/api/private/ping")
            assert response.status_code == 200


            # A cross-origin logout attempt must be rejected.
            response = client.post(
                "/api/auth/logout",
                headers={"Origin": "https://untrusted.example"},
            )
            assert response.status_code == 403

            # The legitimate session must remain valid.
            response = client.get("/api/auth/me")
            assert response.status_code == 200


            # Sign out and revoke the session
            response = client.post(
                "/api/auth/logout",
                headers={"Origin": "http://localhost:3000"},
            )
            assert response.status_code == 200

            response = client.get("/api/auth/me")
            assert response.status_code == 401
    finally:
        app.dependency_overrides.clear()
        engine.dispose()
