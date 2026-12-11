from fastapi import APIRouter

from app.api import incidents, detections, predictions, analytics, models, datasets, health, upload, reports

api_router = APIRouter()

api_router.include_router(health.router, prefix="/health", tags=["Health"])
api_router.include_router(incidents.router, prefix="/incidents", tags=["Incidents"])
api_router.include_router(detections.router, prefix="/detections", tags=["Detections"])
api_router.include_router(predictions.router, prefix="/predictions", tags=["Predictions"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["Analytics"])
api_router.include_router(models.router, prefix="/models", tags=["Models"])
api_router.include_router(datasets.router, prefix="/datasets", tags=["Datasets"])
api_router.include_router(upload.router, prefix="/upload", tags=["Upload"])
api_router.include_router(reports.router, prefix="/reports", tags=["Reports"])