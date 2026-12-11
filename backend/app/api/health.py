from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import Dict, Any

from app.database import get_db
from app.core.config import settings
from app.services.computer_vision import get_computer_vision_service
from app.services.severity import get_severity_classifier
from app.services.prediction import get_risk_predictor
from app.services.nlp import get_nlp_classifier
from app.schemas import HealthResponse

router = APIRouter()


@router.get("", response_model=HealthResponse)
async def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    """
    Health check endpoint.
    Returns status of all services and models.
    """
    # Check database connection
    db_connected = False
    try:
        db.execute(text("SELECT 1"))
        db_connected = True
    except Exception:
        pass

    # Check ML models
    cv_service = get_computer_vision_service()
    severity_classifier = get_severity_classifier()
    risk_predictor = get_risk_predictor()
    nlp_classifier = get_nlp_classifier()

    models_loaded = {
        "computer_vision": cv_service.model_loaded,
        "severity_classifier": severity_classifier.model_loaded,
        "risk_predictor": risk_predictor.model_loaded,
        "nlp_classifier": nlp_classifier.model_loaded,
    }

    return HealthResponse(
        status="healthy" if all(models_loaded.values()) and db_connected else "degraded",
        version=settings.APP_VERSION,
        models_loaded=models_loaded,
        database_connected=db_connected,
    )


@router.get("/ready")
async def readiness_check(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Kubernetes readiness probe.
    Returns 200 if service is ready to accept traffic.
    """
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ready"}
    except Exception:
        return {"status": "not ready"}, 503


@router.get("/live")
async def liveness_check() -> Dict[str, str]:
    """
    Kubernetes liveness probe.
    Returns 200 if service is alive.
    """
    return {"status": "alive"}