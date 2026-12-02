
import io
import re
import stat
import zipfile
from pathlib import PurePosixPath


MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_ZIP_ENTRIES = 200
MAX_ZIP_UNCOMPRESSED = 50 * 1024 * 1024
MAX_ZIP_MEMBER_BYTES = 20 * 1024 * 1024


class UploadValidationError(ValueError):
    pass


def validate_resume_upload(
    filename: str,
    content: bytes,
) -> str:
    if not filename:
        raise UploadValidationError(
            "A filename is required."
        )

    if "/" in filename or "\\" in filename or ":" in filename:
        raise UploadValidationError(
            "Invalid uploaded filename."
        )

    extension = filename.rsplit(".", 1)[-1].lower()

    if extension not in {"tex", "zip"}:
        raise UploadValidationError(
            "Only .tex and .zip files are supported."
        )

    if not content:
        raise UploadValidationError(
            "The uploaded file is empty."
        )

    if len(content) > MAX_UPLOAD_BYTES:
        raise UploadValidationError(
            "The file exceeds the 10 MB limit."
        )

    if extension == "tex":
        if b"\x00" in content:
            raise UploadValidationError(
                "Invalid text file."
            )

        try:
            content.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise UploadValidationError(
                "LaTeX files must use UTF-8 encoding."
            ) from exc

        return "tex"

    validate_zip(content)
    return "zip"


def validate_zip(content: bytes) -> None:
    try:
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            members = archive.infolist()

            if len(members) > MAX_ZIP_ENTRIES:
                raise UploadValidationError(
                    "ZIP contains too many entries."
                )

            total_size = 0
            tex_found = False
            seen_paths: set[str] = set()

            for member in members:
                name = member.filename

                if (
                    not name
                    or "\\" in name
                    or "\x00" in name
                    or re.match(r"^[A-Za-z]:", name)
                ):
                    raise UploadValidationError(
                        "ZIP contains an invalid path."
                    )

                path = PurePosixPath(name)

                if (
                    path.is_absolute()
                    or ".." in path.parts
                ):
                    raise UploadValidationError(
                        "ZIP contains an unsafe path."
                    )

                normalized = str(path)

                if normalized in seen_paths:
                    raise UploadValidationError(
                        "ZIP contains duplicate paths."
                    )

                seen_paths.add(normalized)

                file_mode = member.external_attr >> 16
                if stat.S_ISLNK(file_mode):
                    raise UploadValidationError(
                        "ZIP symbolic links are not allowed."
                    )

                if member.flag_bits & 0x1:
                    raise UploadValidationError(
                        "Encrypted ZIP files are not supported."
                    )

                if member.compress_type not in {
                    zipfile.ZIP_STORED,
                    zipfile.ZIP_DEFLATED,
                }:
                    raise UploadValidationError(
                        "Unsupported ZIP compression."
                    )

                if member.file_size > MAX_ZIP_MEMBER_BYTES:
                    raise UploadValidationError(
                        "ZIP contains an oversized file."
                    )

                total_size += member.file_size

                if total_size > MAX_ZIP_UNCOMPRESSED:
                    raise UploadValidationError(
                        "ZIP exceeds the uncompressed size limit."
                    )

                if (
                    not member.is_dir()
                    and name.lower().endswith(".tex")
                ):
                    tex_found = True

            if not tex_found:
                raise UploadValidationError(
                    "ZIP must contain a .tex file."
                )

            # Validate integrity while enforcing actual
            # decompressed byte limits.
            actual_total = 0

            for member in members:
                if member.is_dir():
                    continue

                member_total = 0

                with archive.open(member) as stream:
                    while chunk := stream.read(65536):
                        member_total += len(chunk)
                        actual_total += len(chunk)

                        if (
                            member_total > MAX_ZIP_MEMBER_BYTES
                            or actual_total > MAX_ZIP_UNCOMPRESSED
                        ):
                            raise UploadValidationError(
                                "ZIP decompression limit exceeded."
                            )

    except (
        zipfile.BadZipFile,
        RuntimeError,
        EOFError,
        OSError,
        NotImplementedError,
    ) as exc:
        raise UploadValidationError(
            "Invalid or unsupported ZIP archive."
        ) from exc
