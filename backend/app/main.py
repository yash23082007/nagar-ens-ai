"""
NagarLens AI - Urban Infrastructure Monitoring Platform
FastAPI Backend Application
"""
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from app.core.config import settings
from app.database import engine, Base
from app.api import api_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    # Startup
    print("Starting NagarLens AI Backend...")

    # Create database tables
    Base.metadata.create_all(bind=engine)

    # Create upload directories
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(os.path.join(settings.UPLOAD_DIR, "originals"), exist_ok=True)
    os.makedirs(os.path.join(settings.UPLOAD_DIR, "annotated"), exist_ok=True)
    os.makedirs(settings.MODELS_DIR, exist_ok=True)

    print("Database tables created")
    print("Upload directories ready")
    print("NagarLens AI Backend started successfully!")

    yield

    # Shutdown
    print("Shutting down NagarLens AI Backend...")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Urban Infrastructure Monitoring Platform with ML-powered incident detection",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files for uploaded images
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Include API router
app.include_router(api_router, prefix="/api/v1")


@app.get("/")
async def root():
    """Root endpoint with API information."""
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "description": "Urban Infrastructure Monitoring Platform",
        "docs": "/docs",
        "health": "/api/v1/health",
    }


@app.get("/favicon.ico")
async def favicon():
    """Favicon endpoint."""
    return FileResponse("favicon.ico") if os.path.exists("favicon.ico") else {"message": "No favicon"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
    )