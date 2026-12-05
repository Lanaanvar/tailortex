
from starlette.datastructures import Headers
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send


MAX_REQUEST_BYTES = 11 * 1024 * 1024


class UploadSizeLimitMiddleware:
    def __init__(
        self,
        app: ASGIApp,
        max_bytes: int = MAX_REQUEST_BYTES,
    ):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(
        self,
        scope: Scope,
        receive: Receive,
        send: Send,
    ):
        
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = scope["path"]
        method = scope["method"]

        protected = (
            (method == "POST" and path == "/api/resumes")
            or (
                method == "PUT"
                and path.startswith("/api/resumes/")
                and path.endswith("/draft")
            )
            or (
                method == "POST"
                and path.startswith("/api/resumes/")
                and path.endswith("/versions")
            )
        )

        if not protected:
            await self.app(scope, receive, send)
            return


        async def reject():
            response = JSONResponse(
                status_code=413,
                content={
                    "detail": "Upload request exceeds the 11 MiB limit."
                },
            )
            await response(scope, receive, send)

        headers = Headers(scope=scope)
        content_length = headers.get("content-length")

        if content_length is not None:
            try:
                declared_size = int(content_length)
            except ValueError:
                response = JSONResponse(
                    {"detail": "Invalid Content-Length header."},
                    status_code=400,
                )
                await response(scope, receive, send)
                return

            if declared_size < 0:
                response = JSONResponse(
                    {"detail": "Invalid Content-Length header."},
                    status_code=400,
                )
                await response(scope, receive, send)
                return

            if declared_size > self.max_bytes:
                await reject()
                return

        # Count the actual incoming bytes, even when
        # Content-Length is missing or inaccurate.
        messages = []
        received_bytes = 0

        while True:
            message = await receive()

            if message["type"] == "http.disconnect":
                return

            if message["type"] != "http.request":
                continue

            received_bytes += len(message.get("body", b""))

            if received_bytes > self.max_bytes:
                await reject()
                return

            messages.append(message)

            if not message.get("more_body", False):
                break

        # Replay the validated body to FastAPI.
        iterator = iter(messages)

        async def replay_receive():
            try:
                return next(iterator)
            except StopIteration:
                return await receive()

        await self.app(scope, replay_receive, send)
