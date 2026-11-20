
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="TailorTeX API",
    description="Backend API for AI-powered LaTeX resume tailoring.",
    version="0.1.0",
)

# Local development only.
# Production CORS origins configured separately.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET"],
    allow_headers=["*"],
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
