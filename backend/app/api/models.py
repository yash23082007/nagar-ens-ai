from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from typing import List, Optional, Dict, Any
import os
import joblib

from app.database import get_db
from app.models import Model as ModelDB
from app.schemas import ModelCreate, ModelUpdate, ModelRead, PaginatedResponse
from app.services.computer_vision import get_computer_vision_service
from app.services.severity import get_severity_classifier
from app.services.prediction import get_risk_predictor
from app.services.nlp import get_nlp_classifier
from app.core.config import settings

router = APIRouter()


@router.post("", response_model=ModelRead, status_code=status.HTTP_201_CREATED)
async def register_model(model: ModelCreate, db: Session = Depends(get_db)) -> ModelRead:
    """
    Register a new model in the model registry.
    """
    db_model = ModelDB(**model.model_dump())
    db.add(db_model)
    db.commit()
    db.refresh(db_model)
    return db_model


@router.get("", response_model=PaginatedResponse)
async def list_models(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    task: Optional[str] = None,
    framework: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db)
) -> PaginatedResponse:
    """
    List registered models with filtering and pagination.
    """
    query = db.query(ModelDB)

    if task:
        query = query.filter(ModelDB.task.ilike(f"%{task}%"))
    if framework:
        query = query.filter(ModelDB.framework == framework)
    if status:
        query = query.filter(ModelDB.status == status)

    query = query.order_by(desc(ModelDB.created_at))

    total = query.count()
    offset = (page - 1) * page_size
    items = query.offset(offset).limit(page_size).all()

    total_pages = (total + page_size - 1) // page_size if total > 0 else 1

    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/loaded", response_model=Dict[str, Any])
async def get_loaded_models() -> Dict[str, Any]:
    """
    Get information about currently loaded ML models in memory.
    """
    cv_service = get_computer_vision_service()
    severity_classifier = get_severity_classifier()
    risk_predictor = get_risk_predictor()
    nlp_classifier = get_nlp_classifier()

    return {
        "computer_vision": cv_service.get_model_info(),
        "severity_classifier": severity_classifier.get_model_info(),
        "risk_predictor": risk_predictor.get_model_info(),
        "nlp_classifier": nlp_classifier.get_model_info(),
    }


@router.get("/{model_id}", response_model=ModelRead)
async def get_model(model_id: int, db: Session = Depends(get_db)) -> ModelRead:
    """
    Get a single model by ID.
    """
    model = db.query(ModelDB).filter(ModelDB.id == model_id).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    return model


@router.patch("/{model_id}", response_model=ModelRead)
async def update_model(
    model_id: int,
    model_update: ModelUpdate,
    db: Session = Depends(get_db)
) -> ModelRead:
    """
    Update a model record.
    """
    model = db.query(ModelDB).filter(ModelDB.id == model_id).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    update_data = model_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(model, field, value)

    db.commit()
    db.refresh(model)
    return model


@router.delete("/{model_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_model(model_id: int, db: Session = Depends(get_db)):
    """
    Delete a model record (does not delete model files).
    """
    model = db.query(ModelDB).filter(ModelDB.id == model_id).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    db.delete(model)
    db.commit()


@router.post("/{model_id}/set-active", response_model=ModelRead)
async def set_model_active(model_id: int, db: Session = Depends(get_db)) -> ModelRead:
    """
    Set a model as the active/operational model for its task.
    Deactivates other models with the same task.
    """
    model = db.query(ModelDB).filter(ModelDB.id == model_id).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    # Deactivate other models with same task
    db.query(ModelDB).filter(
        and_(ModelDB.task == model.task, ModelDB.id != model_id)
    ).update({"status": "deprecated"})

    # Activate this model
    model.status = "operational"
    db.commit()
    db.refresh(model)

    return model


@router.get("/{model_id}/download")
async def download_model(model_id: int, db: Session = Depends(get_db)) -> FileResponse:
    """
    Download a registered model file from the configured model directory.
    """
    model = db.query(ModelDB).filter(ModelDB.id == model_id).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")

    if not model.model_path:
        raise HTTPException(status_code=404, detail="Model file not found on disk")

    model_dir = Path(settings.MODELS_DIR).resolve()
    model_path = Path(model.model_path)
    if not model_path.is_absolute():
        model_path = model_dir / model_path
    model_path = model_path.resolve()

    try:
        model_path.relative_to(model_dir)
    except ValueError:
        raise HTTPException(status_code=404, detail="Model file not found on disk")

    if not model_path.is_file():
        raise HTTPException(status_code=404, detail="Model file not found on disk")

    return FileResponse(
        path=model_path,
        filename=model_path.name,
        media_type="application/octet-stream",
    )


@router.post("/sync-from-disk")
async def sync_models_from_disk(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Scan model directory and register any unregistered model files.
    """
    model_dir = Path(settings.MODELS_DIR)
    if not model_dir.exists():
        return {"message": "Model directory does not exist", "synced": 0}

    synced = 0
    errors = []

    for model_file in model_dir.rglob("*.joblib"):
        try:
            # Try to load model metadata
            model_data = joblib.load(model_file)

            # Check if already registered
            existing = db.query(ModelDB).filter(
                ModelDB.model_path == str(model_file)
            ).first()

            if existing:
                continue

            # Extract metadata
            name = model_data.get("name", model_file.stem)
            version = model_data.get("version", "1.0.0")
            task = model_data.get("task", "unknown")
            framework = model_data.get("framework", "sklearn")

            # Create model record
            db_model = ModelDB(
                name=name,
                version=version,
                task=task,
                framework=framework,
                model_path=str(model_file),
                supported_classes=model_data.get("supported_classes"),
                input_requirements=model_data.get("input_requirements"),
                output_format=model_data.get("output_format"),
                metrics=model_data.get("metrics"),
                status="operational",
            )
            db.add(db_model)
            synced += 1

        except Exception as e:
            errors.append({"file": str(model_file), "error": str(e)})

    db.commit()

    return {
        "message": f"Synced {synced} models from disk",
        "synced": synced,
        "errors": errors,
    }


@router.get("/stats/summary")
async def get_model_stats(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Get model registry statistics.
    """
    total = db.query(func.count(ModelDB.id)).scalar() or 0

    by_task = db.query(
        ModelDB.task,
        func.count(ModelDB.id)
    ).group_by(ModelDB.task).all()

    by_framework = db.query(
        ModelDB.framework,
        func.count(ModelDB.id)
    ).group_by(ModelDB.framework).all()

    by_status = db.query(
        ModelDB.status,
        func.count(ModelDB.id)
    ).group_by(ModelDB.status).all()

    return {
        "total_models": total,
        "by_task": {t[0]: t[1] for t in by_task},
        "by_framework": {f[0]: f[1] for f in by_framework},
        "by_status": {s[0]: s[1] for s in by_status},
    }


# Import for sync_models_from_disk
from pathlib import Path
from sqlalchemy import and_