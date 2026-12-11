import os
from pathlib import Path
from functools import lru_cache
from pydantic_settings import BaseSettings
from typing import Optional

BASE_DIR = Path(__file__).resolve().parent.parent.parent.parent


class Settings(BaseSettings):
    APP_NAME: str = "NagarLens AI"
    APP_VERSION: str = "1.0.0"
    API_V1_PREFIX: str = "/api/v1"
    DEBUG: bool = True

    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{BASE_DIR}/backend/nagarlens.db"
    )

    # Model paths
    MODELS_DIR: Path = BASE_DIR / "models" / "weights"
    UPLOAD_DIR: Path = BASE_DIR / "uploads"
    MAX_UPLOAD_SIZE: int = 10 * 1024 * 1024  # 10MB
    YOLO_MODEL_PATH: Optional[str] = os.getenv("YOLO_MODEL_PATH", str(BASE_DIR / "models" / "weights" / "yolov8n.pt"))

    # ML settings
    CONFIDENCE_THRESHOLD: float = 0.35
    DETECTION_CONFIDENCE_THRESHOLD: float = 0.35
    DETECTION_IOU_THRESHOLD: float = 0.45
    SEVERITY_THRESHOLD_AREA_RATIO: float = 0.15

    # Geospatial
    DEFAULT_CITY: str = "Jaipur"
    DEFAULT_LAT: float = 26.9124
    DEFAULT_LON: float = 75.7873

    # CORS
    ALLOWED_ORIGINS: list = ["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000", "http://127.0.0.1:3001"]

    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    class Config:
        env_file = BASE_DIR / ".env"
        case_sensitive = True


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

# Ensure directories exist
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.MODELS_DIR.mkdir(parents=True, exist_ok=True)