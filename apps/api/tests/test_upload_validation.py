
from io import BytesIO
import stat
import warnings
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

import pytest

from app.services.upload_validation import (
    UploadValidationError,
    validate_resume_upload,
)


def make_zip(files: dict[str, bytes]) -> bytes:
    buffer = BytesIO()

    with ZipFile(buffer, "w", compression=ZIP_DEFLATED) as archive:
        for name, content in files.items():
            archive.writestr(name, content)

    return buffer.getvalue()


def test_valid_overleaf_zip():
    content = make_zip({
        "main.tex": b"\\documentclass{article}",
        "sections/experience.tex": b"Experience",
        "README.md": b"Test project",
    })

    assert validate_resume_upload(
        "resume.zip", content
    ) == "zip"


def test_reject_path_traversal():
    content = make_zip({
        "../private.tex": b"unsafe",
    })

    with pytest.raises(UploadValidationError):
        validate_resume_upload("resume.zip", content)


def test_reject_absolute_path():
    content = make_zip({
        "/etc/main.tex": b"unsafe",
    })

    with pytest.raises(UploadValidationError):
        validate_resume_upload("resume.zip", content)


def test_reject_duplicate_zip_paths():
    buffer = BytesIO()

    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UserWarning)

        with ZipFile(buffer, "w") as archive:
            archive.writestr("main.tex", b"First")
            archive.writestr("main.tex", b"Second")

    with pytest.raises(UploadValidationError):
        validate_resume_upload("resume.zip", buffer.getvalue())


def test_reject_zip_symlink():
    buffer = BytesIO()

    symlink = ZipInfo("main.tex")
    symlink.create_system = 3
    symlink.external_attr = (
        stat.S_IFLNK | 0o777
    ) << 16

    with ZipFile(buffer, "w") as archive:
        archive.writestr(symlink, b"../../private.tex")

    with pytest.raises(UploadValidationError):
        validate_resume_upload("resume.zip", buffer.getvalue())


def test_reject_oversized_uncompressed_member():
    content = make_zip({
        "main.tex": b"A" * (21 * 1024 * 1024),
    })

    with pytest.raises(UploadValidationError):
        validate_resume_upload("resume.zip", content)


def test_reject_too_many_zip_entries():
    files = {
        f"sections/{i}.tex": b"Test"
        for i in range(201)
    }

    content = make_zip(files)

    with pytest.raises(UploadValidationError):
        validate_resume_upload("resume.zip", content)


def test_reject_zip_without_tex():
    content = make_zip({
        "README.md": b"No LaTeX source",
    })

    with pytest.raises(UploadValidationError):
        validate_resume_upload("resume.zip", content)


def test_reject_malformed_zip():
    with pytest.raises(UploadValidationError):
        validate_resume_upload(
            "resume.zip",
            b"This is not a ZIP archive",
        )


def test_reject_unsupported_file():
    with pytest.raises(UploadValidationError):
        validate_resume_upload(
            "resume.exe",
            b"Invalid file type",
        )


def test_reject_invalid_utf8_tex():
    with pytest.raises(UploadValidationError):
        validate_resume_upload(
            "resume.tex",
            b"\xff\xfe",
        )
