from fastapi import FastAPI
from fastapi import Depends
from app.api.auth import CurrentUser, router as auth_router
from fastapi.middleware.cors import CORSMiddleware
from app.api.resumes import router as resumes_router
from app.middleware.upload_limit import UploadSizeLimitMiddleware

app = FastAPI(
    title="TailorTeX API",
    description="Backend API for AI-powered LaTeX resume tailoring.",
    version="0.1.0",
)

app.add_middleware(UploadSizeLimitMiddleware)
app.include_router(auth_router)
app.include_router(resumes_router)

# Local development only.
# Production CORS origins configured separately.

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "PUT"],
    allow_headers=["Content-Type"],
)


@app.get("/")
async def root():
    return {
        "application": "TailorTeX",
        "message": "TailorTeX API is running",
        "version": "0.1.0",
    }


@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "tailortex-api",
    }


@app.get("/api/private/ping")
def private_ping(user: CurrentUser):
    return {
        "message": "Authenticated request successful.",
        "user_id": user.id,
    }
