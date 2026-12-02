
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

from app.api.auth import CurrentUser, trusted_origin
from app.core.config import get_settings
from app.core.database import get_db
from app.models.entities import Resume, ResumeVersion
from app.services.storage import (
    create_r2_client,
    make_storage_key,
    upload_bytes,
)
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
            logger.exception(
                "Orphaned R2 object cleanup failed"
            )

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
        )
        for resume in records
    ]

