
from io import BytesIO
from uuid import uuid4

import boto3
from botocore.config import Config

from app.core.config import Settings


class StorageConfigurationError(Exception):
    pass


def create_r2_client(settings: Settings):
    required = {
        "R2_ENDPOINT_URL": settings.r2_endpoint_url,
        "R2_ACCESS_KEY_ID": settings.r2_access_key_id,
        "R2_SECRET_ACCESS_KEY": settings.r2_secret_access_key,
        "R2_BUCKET_NAME": settings.r2_bucket_name,
    }

    missing = [
        name for name, value in required.items()
        if not value
    ]

    if missing:
        raise StorageConfigurationError(
            "R2 configuration is incomplete: "
            + ", ".join(missing)
        )

    return boto3.client(
        "s3",
        endpoint_url=settings.r2_endpoint_url,
        aws_access_key_id=settings.r2_access_key_id,
        aws_secret_access_key=settings.r2_secret_access_key,
        region_name="auto",
        config=Config(
            signature_version="s3v4",
            connect_timeout=10,
            read_timeout=20,
            retries={"max_attempts": 2},
        ),
    )


def make_storage_key(
    user_id: str,
    resume_id: str,
    version_id: str,
    extension: str,
) -> str:
    if extension not in {"tex", "zip"}:
        raise ValueError("Unsupported file extension.")

    return (
        f"users/{user_id}/resumes/{resume_id}/"
        f"versions/{version_id}/original.{extension}"
    )


def upload_bytes(
    client,
    bucket: str,
    key: str,
    content: bytes,
    extension: str,
) -> None:
    content_type = (
        "application/zip"
        if extension == "zip"
        else "application/x-tex"
    )

    client.upload_fileobj(
        BytesIO(content),
        bucket,
        key,
        ExtraArgs={
            "ContentType": content_type,
        },
    )
