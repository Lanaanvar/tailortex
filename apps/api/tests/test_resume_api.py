from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.api import resumes
from app.api.auth import current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.main import app
from app.models import Base
from app.models.entities import Resume, ResumeVersion, User
from io import BytesIO

ORIGIN = {"Origin": "http://localhost:3000"}


@pytest.fixture
def upload_client(monkeypatch):
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    Base.metadata.create_all(engine)

    factory = sessionmaker(
        bind=engine,
        expire_on_commit=False,
    )

    with factory() as db:
        user = User(
            google_subject="upload-test-user",
            email="owner@example.com",
        )
        db.add(user)
        db.commit()

    def override_db():
        with factory() as db:
            yield db

    settings = SimpleNamespace(
        frontend_origin="http://localhost:3000",
        r2_bucket_name="test-bucket",
    )

    mock_r2 = Mock()
    mock_upload = Mock()

    monkeypatch.setattr(
        resumes,
        "create_r2_client",
        lambda settings: mock_r2,
    )
    monkeypatch.setattr(
        resumes,
        "upload_bytes",
        mock_upload,
    )

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[current_user] = lambda: user

    try:
        with TestClient(app) as client:
            yield client, factory, mock_r2, mock_upload
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_valid_tex_upload(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    response = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "master_resume.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )

    assert response.status_code == 201, response.text

    body = response.json()
    assert body["name"] == "master_resume"
    assert body["source_format"] == "tex"
    assert body["version_number"] == 1

    mock_upload.assert_called_once()

    with factory() as db:
        stored_resume = db.scalar(select(Resume))
        stored_version = db.scalar(select(ResumeVersion))

        assert stored_resume is not None
        assert stored_version is not None
        assert stored_version.resume_id == stored_resume.id
        assert stored_version.version_number == 1
        assert stored_version.storage_key.startswith(f"users/{stored_resume.user_id}/")


def test_invalid_file_is_rejected(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    response = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "malware.exe",
                b"invalid content",
                "application/octet-stream",
            )
        },
    )

    assert response.status_code == 400
    mock_upload.assert_not_called()

    with factory() as db:
        assert db.scalar(select(Resume)) is None


def test_untrusted_origin_is_rejected(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    response = client.post(
        "/api/resumes",
        headers={"Origin": "https://untrusted.example"},
        files={
            "file": (
                "resume.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )

    assert response.status_code == 403
    mock_upload.assert_not_called()


def test_database_failure_cleans_up_r2(
    upload_client,
    monkeypatch,
):
    client, factory, mock_r2, mock_upload = upload_client

    original_commit = Session.commit

    def failing_commit(self):
        if any(isinstance(item, Resume) for item in self.new):
            raise RuntimeError("Simulated database failure")

        return original_commit(self)

    monkeypatch.setattr(
        Session,
        "commit",
        failing_commit,
    )

    response = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "resume.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )

    assert response.status_code == 500
    mock_upload.assert_called_once()
    mock_r2.delete_object.assert_called_once()

    with factory() as db:
        assert db.scalar(select(Resume)) is None


def test_unauthenticated_upload_is_rejected(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    # Remove the authentication override so FastAPI
    # performs real session validation.
    del app.dependency_overrides[current_user]

    response = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "resume.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )

    assert response.status_code == 401
    mock_upload.assert_not_called()


def test_resume_list_starts_empty(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    response = client.get("/api/resumes")

    assert response.status_code == 200
    assert response.json() == []


def test_uploaded_resume_appears_in_library(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "my_resume.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )

    assert upload.status_code == 201

    response = client.get("/api/resumes")

    assert response.status_code == 200

    records = response.json()

    assert len(records) == 1
    assert records[0]["id"] == upload.json()["id"]
    assert records[0]["name"] == "my_resume"
    assert records[0]["source_format"] == "tex"

    # Internal storage keys must not be exposed.
    assert "storage_key" not in records[0]


def test_resume_list_filters_other_users(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    with factory() as db:
        another_user = User(
            google_subject="another-google-user",
            email="another@example.com",
        )

        db.add(another_user)
        db.flush()

        another_resume = Resume(
            user_id=another_user.id,
            name="private_resume",
            source_format="tex",
        )

        db.add(another_resume)
        db.commit()

    response = client.get("/api/resumes")

    assert response.status_code == 200
    assert response.json() == []


def test_unauthenticated_resume_list_is_rejected(
    upload_client,
):
    client, factory, mock_r2, mock_upload = upload_client

    del app.dependency_overrides[current_user]

    response = client.get("/api/resumes")

    assert response.status_code == 401


def test_download_original_resume(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    original = b"\\documentclass{article}\nHello TailorTeX"

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "resume.tex",
                original,
                "application/x-tex",
            )
        },
    )

    assert upload.status_code == 201

    resume_id = upload.json()["id"]

    mock_r2.get_object.return_value = {
        "Body": BytesIO(original),
    }

    response = client.get(f"/api/resumes/{resume_id}/download")

    assert response.status_code == 200
    assert response.content == original
    assert "attachment" in response.headers["content-disposition"]

    mock_r2.get_object.assert_called_once()


def test_download_unknown_resume_returns_404(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    response = client.get("/api/resumes/nonexistent-resume/download")

    assert response.status_code == 404
    mock_r2.get_object.assert_not_called()


def test_cannot_download_another_users_resume(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    with factory() as db:
        another_user = User(
            google_subject="different-download-user",
            email="different@example.com",
        )

        db.add(another_user)
        db.flush()

        another_resume = Resume(
            user_id=another_user.id,
            name="private_resume",
            source_format="tex",
        )

        db.add(another_resume)
        db.flush()

        private_resume_id = another_resume.id
        db.commit()

    response = client.get(f"/api/resumes/{private_resume_id}/download")

    assert response.status_code == 404
    mock_r2.get_object.assert_not_called()


def test_delete_resume_removes_storage_and_metadata(
    upload_client,
):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "delete_me.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )

    assert upload.status_code == 201
    resume_id = upload.json()["id"]

    response = client.delete(
        f"/api/resumes/{resume_id}",
        headers=ORIGIN,
    )

    assert response.status_code == 204
    mock_r2.delete_object.assert_called_once()

    with factory() as db:
        assert db.get(Resume, resume_id) is None
        assert db.scalar(select(ResumeVersion)) is None


def test_delete_resume_requires_trusted_origin(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "resume.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )

    resume_id = upload.json()["id"]

    response = client.delete(
        f"/api/resumes/{resume_id}",
        headers={"Origin": "https://untrusted.example"},
    )

    assert response.status_code == 403
    mock_r2.delete_object.assert_not_called()

    with factory() as db:
        assert db.get(Resume, resume_id) is not None


def test_delete_failure_preserves_metadata_for_retry(
    upload_client,
):
    from botocore.exceptions import ClientError

    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "retry.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )

    resume_id = upload.json()["id"]

    mock_r2.delete_object.side_effect = ClientError(
        {
            "Error": {
                "Code": "ServiceUnavailable",
                "Message": "Simulated R2 failure",
            }
        },
        "DeleteObject",
    )

    response = client.delete(
        f"/api/resumes/{resume_id}",
        headers=ORIGIN,
    )

    assert response.status_code == 503

    with factory() as db:
        resume = db.get(Resume, resume_id)
        assert resume is not None
        assert resume.deletion_pending is True
        assert db.scalar(select(ResumeVersion)) is not None

    # Make R2 available again and retry.
    mock_r2.delete_object.side_effect = None

    retry = client.delete(
        f"/api/resumes/{resume_id}",
        headers=ORIGIN,
    )

    assert retry.status_code == 204

    with factory() as db:
        assert db.get(Resume, resume_id) is None


def test_cannot_delete_another_users_resume(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    with factory() as db:
        other_user = User(
            google_subject="other-delete-user",
            email="other@example.com",
        )

        db.add(other_user)
        db.flush()

        private_resume = Resume(
            user_id=other_user.id,
            name="other_resume",
            source_format="tex",
        )

        db.add(private_resume)
        db.flush()

        private_id = private_resume.id
        db.commit()

    response = client.delete(
        f"/api/resumes/{private_id}",
        headers=ORIGIN,
    )

    assert response.status_code == 404
    mock_r2.delete_object.assert_not_called()


def test_r2_upload_failure_does_not_save_metadata(
    upload_client,
):
    from botocore.exceptions import ClientError

    client, factory, mock_r2, mock_upload = upload_client

    mock_upload.side_effect = ClientError(
        {
            "Error": {
                "Code": "ServiceUnavailable",
                "Message": "Simulated R2 outage",
            }
        },
        "PutObject",
    )

    response = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "resume.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )

    assert response.status_code == 503

    # The client must not receive internal storage details.
    assert "Simulated R2 outage" not in response.text

    # No database record should exist after the failure.
    with factory() as db:
        assert db.scalar(select(Resume)) is None
        assert db.scalar(select(ResumeVersion)) is None

def test_load_tex_source(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    original = b"\\documentclass{article}\nOriginal source"

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={"file": ("resume.tex", original, "application/x-tex")},
    )
    assert upload.status_code == 201

    mock_r2.get_object.return_value = {"Body": BytesIO(original)}

    response = client.get(
        f"/api/resumes/{upload.json()['id']}/source"
    )

    assert response.status_code == 200
    assert response.json()["content"] == original.decode("utf-8")
    assert response.json()["version_number"] == 1


def test_save_creates_new_version(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "resume.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )
    assert upload.status_code == 201
    resume_id = upload.json()["id"]

    updated = "\\documentclass{article}\nUpdated text"

    response = client.post(
        f"/api/resumes/{resume_id}/versions",
        headers=ORIGIN,
        json={"content": updated, "base_version": 1},
    )

    assert response.status_code == 201
    assert response.json()["version_number"] == 2

    with factory() as db:
        versions = db.scalars(
            select(ResumeVersion)
            .where(ResumeVersion.resume_id == resume_id)
            .order_by(ResumeVersion.version_number)
        ).all()

        assert [v.version_number for v in versions] == [1, 2]
        assert versions[0].storage_key != versions[1].storage_key

    assert mock_upload.call_args.args[3] == updated.encode("utf-8")


def test_stale_version_save_is_rejected(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={
            "file": (
                "resume.tex",
                b"\\documentclass{article}",
                "application/x-tex",
            )
        },
    )
    assert upload.status_code == 201
    resume_id = upload.json()["id"]

    first = client.post(
        f"/api/resumes/{resume_id}/versions",
        headers=ORIGIN,
        json={"content": "Version two", "base_version": 1},
    )
    assert first.status_code == 201

    stale = client.post(
        f"/api/resumes/{resume_id}/versions",
        headers=ORIGIN,
        json={"content": "Outdated edit", "base_version": 1},
    )

    assert stale.status_code == 409

    with factory() as db:
        versions = db.scalars(
            select(ResumeVersion).where(
                ResumeVersion.resume_id == resume_id
            )
        ).all()

        assert len(versions) == 2

def test_version_history_lists_saved_versions(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={"file": (
            "resume.tex",
            b"\\documentclass{article}",
            "application/x-tex",
        )},
    )
    resume_id = upload.json()["id"]

    saved = client.post(
        f"/api/resumes/{resume_id}/versions",
        headers=ORIGIN,
        json={"content": "Second version", "base_version": 1},
    )
    assert saved.status_code == 201

    response = client.get(f"/api/resumes/{resume_id}/versions")

    assert response.status_code == 200
    assert [
        v["version_number"] for v in response.json()["versions"]
    ] == [2, 1]


def test_read_specific_version(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={"file": (
            "resume.tex",
            b"Original",
            "application/x-tex",
        )},
    )
    resume_id = upload.json()["id"]

    mock_r2.get_object.return_value = {
        "Body": BytesIO(b"Original"),
    }

    response = client.get(
        f"/api/resumes/{resume_id}/source?version=1"
    )

    assert response.status_code == 200
    assert response.json()["version_number"] == 1
    assert response.json()["content"] == "Original"


def test_unknown_version_returns_404(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={"file": (
            "resume.tex",
            b"Original",
            "application/x-tex",
        )},
    )
    resume_id = upload.json()["id"]

    response = client.get(
        f"/api/resumes/{resume_id}/source?version=999"
    )

    assert response.status_code == 404

def test_draft_does_not_create_permanent_version(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={"file": (
            "resume.tex",
            b"\\documentclass{article}",
            "application/x-tex",
        )},
    )
    assert upload.status_code == 201
    resume_id = upload.json()["id"]

    response = client.put(
        f"/api/resumes/{resume_id}/draft",
        headers=ORIGIN,
        json={
            "content": "Unfinished changes",
            "base_version": 1,
            "expected_revision": 0,
        },
    )

    assert response.status_code == 200
    assert response.json()["revision"] == 1

    with factory() as db:
        versions = db.scalars(
            select(ResumeVersion).where(
                ResumeVersion.resume_id == resume_id
            )
        ).all()

        assert len(versions) == 1


def test_draft_revision_conflict(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={"file": (
            "resume.tex",
            b"Original",
            "application/x-tex",
        )},
    )
    assert upload.status_code == 201
    resume_id = upload.json()["id"]

    first = client.put(
        f"/api/resumes/{resume_id}/draft",
        headers=ORIGIN,
        json={
            "content": "First draft",
            "base_version": 1,
            "expected_revision": 0,
        },
    )
    assert first.status_code == 200

    stale = client.put(
        f"/api/resumes/{resume_id}/draft",
        headers=ORIGIN,
        json={
            "content": "Stale draft",
            "base_version": 1,
            "expected_revision": 0,
        },
    )

    assert stale.status_code == 409


def test_draft_can_be_retrieved_and_discarded(upload_client):
    client, factory, mock_r2, mock_upload = upload_client

    upload = client.post(
        "/api/resumes",
        headers=ORIGIN,
        files={"file": (
            "resume.tex",
            b"Original",
            "application/x-tex",
        )},
    )
    assert upload.status_code == 201
    resume_id = upload.json()["id"]

    saved = client.put(
        f"/api/resumes/{resume_id}/draft",
        headers=ORIGIN,
        json={
            "content": "Recoverable draft",
            "base_version": 1,
            "expected_revision": 0,
        },
    )
    assert saved.status_code == 200

    mock_r2.get_object.return_value = {
        "Body": BytesIO(b"Recoverable draft")
    }

    loaded = client.get(
        f"/api/resumes/{resume_id}/draft"
    )

    assert loaded.status_code == 200
    assert loaded.json()["content"] == "Recoverable draft"

    deleted = client.delete(
        f"/api/resumes/{resume_id}/draft",
        headers=ORIGIN,
    )
    assert deleted.status_code == 204

    after = client.get(
        f"/api/resumes/{resume_id}/draft"
    )

    assert after.status_code == 200
    assert after.json()["content"] is None
    assert after.json()["revision"] == 2

