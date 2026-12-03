
import asyncio

from fastapi.testclient import TestClient

from app.main import app
from app.middleware.upload_limit import (
    MAX_REQUEST_BYTES,
    UploadSizeLimitMiddleware,
)


def test_oversized_request_is_rejected():
    with TestClient(app) as client:
        response = client.post(
            "/api/resumes",
            content=b"x" * (MAX_REQUEST_BYTES + 1),
            headers={
                "Content-Type": "application/octet-stream",
            },
        )

    assert response.status_code == 413


def test_regular_health_request_is_unaffected():
    with TestClient(app) as client:
        response = client.get("/api/health")

    assert response.status_code == 200


def test_chunked_body_without_content_length_is_rejected():
    async def run_test():
        responses = []

        async def downstream(scope, receive, send):
            raise AssertionError(
                "Oversized body reached downstream application"
            )

        middleware = UploadSizeLimitMiddleware(
            downstream,
            max_bytes=10,
        )

        scope = {
            "type": "http",
            "method": "POST",
            "path": "/api/resumes",
            "headers": [],
        }

        chunks = iter([
            {
                "type": "http.request",
                "body": b"12345678",
                "more_body": True,
            },
            {
                "type": "http.request",
                "body": b"12345",
                "more_body": False,
            },
        ])

        async def receive():
            return next(chunks)

        async def send(message):
            responses.append(message)

        await middleware(scope, receive, send)

        assert responses[0]["status"] == 413

    asyncio.run(run_test())
