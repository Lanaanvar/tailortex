from pathlib import Path
from uuid import uuid4

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
)
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError
from app.models.entities import TailoringSession
from app.api.auth import CurrentUser, trusted_origin
from app.core.config import get_settings
from app.core.database import get_db
from app.models.entities import Resume, ResumeVersion
from app.services.storage import (
    create_r2_client,
    make_storage_key,
    upload_bytes,
)
from fastapi import Response

from app.services.upload_validation import (
    MAX_UPLOAD_BYTES,
    UploadValidationError,
    validate_resume_upload,
)
from datetime import datetime

from pydantic import BaseModel
from sqlalchemy import select

import logging

from botocore.exceptions import BotoCoreError, ClientError
from fastapi import status

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/resumes",
    tags=["Resumes"],
)


class ResumeSummary(BaseModel):
    id: str
    name: str
    source_format: str
    created_at: datetime
    deletion_pending: bool



@router.post("", status_code=201)
async def create_resume(
    user: CurrentUser,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    settings=Depends(get_settings),
    _=Depends(trusted_origin),
):
    try:
        content = await file.read(MAX_UPLOAD_BYTES + 1)
    finally:
        await file.close()

    try:
        extension = validate_resume_upload(
            file.filename or "",
            content,
        )
    except UploadValidationError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc

    filename = file.filename or "resume.tex"
    name = Path(filename).stem

    resume_id = str(uuid4())
    version_id = str(uuid4())

    key = make_storage_key(
        user.id,
        resume_id,
        version_id,
        extension,
    )

    resume = Resume(
        id=resume_id,
        user_id=user.id,
        name=name,
        source_format=extension,
    )

    version = ResumeVersion(
        id=version_id,
        resume_id=resume_id,
        version_number=1,
        storage_key=key,
    )

    try:
        client = create_r2_client(settings)
    except Exception:
        logger.exception("R2 client configuration failed")
        raise HTTPException(
            status_code=503,
            detail="Resume storage is unavailable.",
        )

    try:
        upload_bytes(
            client,
            settings.r2_bucket_name,
            key,
            content,
            extension,
        )
    except (BotoCoreError, ClientError, OSError):
        logger.exception("Resume upload to R2 failed")
        raise HTTPException(
            status_code=503,
            detail="Unable to store resume. Please try again.",
        )

    try:
        db.add(resume)
        db.add(version)
        db.commit()

    except Exception:
        db.rollback()
        logger.exception("Resume database persistence failed")

        try:
            client.delete_object(
                Bucket=settings.r2_bucket_name,
                Key=key,
            )
        except Exception:
            logger.exception("Orphaned R2 object cleanup failed")

        raise HTTPException(
            status_code=500,
            detail="Unable to save resume metadata.",
        )
    return {
        "id": resume.id,
        "name": resume.name,
        "source_format": resume.source_format,
        "version_number": 1,
    }


@router.get("", response_model=list[ResumeSummary])
def list_resumes(
    user: CurrentUser,
    db: Session = Depends(get_db),
):
    records = db.scalars(
        select(Resume)
        .where(Resume.user_id == user.id)
        .order_by(Resume.created_at.desc(), Resume.id.desc())
    ).all()

    return [
        ResumeSummary(
            id=resume.id,
            name=resume.name,
            source_format=resume.source_format,
            created_at=resume.created_at,
            deletion_pending=resume.deletion_pending,

        )
        for resume in records
    ]


@router.get("/{resume_id}/download")
def download_resume(
    resume_id: str,
    user: CurrentUser,
    db: Session = Depends(get_db),
    settings=Depends(get_settings),
):
    # Never retrieve a resume without checking ownership.
    resume = db.scalar(
        select(Resume).where(
            Resume.id == resume_id,
            Resume.user_id == user.id,
        )
    )

    if resume is None:
        raise HTTPException(
            status_code=404,
            detail="Resume not found.",
        )
        
    if resume.deletion_pending:
        raise HTTPException(
            status_code=409,
            detail="This resume is pending deletion.",
        )

    # Retrieve the latest saved version.
    version = db.scalar(
        select(ResumeVersion)
        .where(ResumeVersion.resume_id == resume.id)
        .order_by(ResumeVersion.version_number.desc())
        .limit(1)
    )

    if version is None:
        raise HTTPException(
            status_code=404,
            detail="Resume version not found.",
        )

    try:
        client = create_r2_client(settings)

        result = client.get_object(
            Bucket=settings.r2_bucket_name,
            Key=version.storage_key,
        )

        body = result["Body"]

        try:
            # Uploaded originals are currently limited to 10 MB.
            # Guard downloads against unexpectedly large objects.
            content = body.read(MAX_UPLOAD_BYTES + 1)
        finally:
            body.close()

        if len(content) > MAX_UPLOAD_BYTES:
            raise ValueError("Stored object exceeds size limit.")

    except (BotoCoreError, ClientError, OSError, ValueError):
        logger.exception("Unable to retrieve resume from R2")
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve resume file.",
        )
    except Exception:
        logger.exception("Unexpected resume storage failure")
        raise HTTPException(
            status_code=503,
            detail="Resume storage is unavailable.",
        )

    extension = resume.source_format

    if extension not in {"tex", "zip"}:
        raise HTTPException(
            status_code=500,
            detail="Unsupported stored resume format.",
        )

    # Use a generated filename to avoid unsafe filenames
    # appearing in Content-Disposition headers.
    filename = f"resume-{resume.id}.{extension}"

    return Response(
        content=content,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": (f'attachment; filename="{filename}"'),
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("/{resume_id}", status_code=204)
def delete_resume(
    resume_id: str,
    user: CurrentUser,
    db: Session = Depends(get_db),
    settings=Depends(get_settings),
    _: None = Depends(trusted_origin),
):
    # Restrict all operations to the authenticated owner.
    resume = db.scalar(
        select(Resume).where(
            Resume.id == resume_id,
            Resume.user_id == user.id,
        )
    )

    if resume is None:
        raise HTTPException(
            status_code=404,
            detail="Resume not found.",
        )

    # Existing tailoring sessions may reference this resume.
    # Until session deletion is implemented, refuse deletion
    # rather than violating a database foreign key.
    related_session = db.scalar(
        select(TailoringSession.id)
        .where(TailoringSession.resume_id == resume.id)
        .limit(1)
    )

    if related_session is not None:
        raise HTTPException(
            status_code=409,
            detail=(
                "This resume is linked to a tailoring session "
                "and cannot be deleted yet."
            ),
        )

    versions = db.scalars(
        select(ResumeVersion)
        .where(ResumeVersion.resume_id == resume.id)
        .order_by(ResumeVersion.version_number)
    ).all()

    # Persist deletion intent before removing cloud objects.
    if not resume.deletion_pending:
        try:
            resume.deletion_pending = True
            db.commit()
        except SQLAlchemyError:
            db.rollback()
            logger.exception("Could not mark resume deletion pending")
            raise HTTPException(
                status_code=500,
                detail="Unable to begin resume deletion.",
            )

    try:
        client = create_r2_client(settings)

        for version in versions:
            client.delete_object(
                Bucket=settings.r2_bucket_name,
                Key=version.storage_key,
            )

    except Exception:
        logger.exception(
            "R2 deletion failed for resume %s",
            resume_id,
        )
        raise HTTPException(
            status_code=503,
            detail=("Storage deletion failed. " "The operation can be retried."),
        )

    # Remove database metadata only after R2 cleanup.

    try:
        # Delete child records first.
        for version in versions:
            db.delete(version)

        # Execute version deletions before deleting the parent.
        db.flush()

        # Now the resume is no longer referenced by its versions.
        db.delete(resume)
        db.commit()


    except SQLAlchemyError:
        db.rollback()
        logger.exception("Resume database cleanup failed")
        raise HTTPException(
            status_code=500,
            detail=(
                "Storage cleanup completed, but database "
                "cleanup failed. Retry deletion."
            ),
        )
