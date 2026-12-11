from fastapi import APIRouter, Depends, HTTPException, Query, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from typing import List, Optional, Dict, Any
import os
import uuid
import shutil
from pathlib import Path
from datetime import datetime

from app.database import get_db
from app.models import Incident, Detection, IncidentCategory, SeverityLevel, SourceType
from app.schemas import DetectionCreate, DetectionRead, ImageUploadResponse, PaginatedResponse
from app.services.computer_vision import get_computer_vision_service
from app.services.severity import get_severity_classifier
from app.core.config import settings

router = APIRouter()

# Allowed image extensions
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tiff"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


def validate_image_file(file: UploadFile) -> None:
    """Validate uploaded image file."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
        )

    # Check file size (read first chunk)
    file.file.seek(0, 2)  # Seek to end
    size = file.file.tell()
    file.file.seek(0)  # Reset to beginning

    if size > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail=f"File too large. Max size: {MAX_FILE_SIZE / 1024 / 1024} MB")


def save_uploaded_file(file: UploadFile, subdir: str = "uploads") -> str:
    """Save uploaded file and return relative path."""
    # Create unique filename
    ext = Path(file.filename).suffix.lower()
    unique_name = f"{uuid.uuid4().hex}{ext}"

    # Create directory
    upload_dir = Path(settings.UPLOAD_DIR) / subdir
    upload_dir.mkdir(parents=True, exist_ok=True)

    file_path = upload_dir / unique_name

    # Save file
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Return relative path from upload directory
    return str(file_path.relative_to(settings.UPLOAD_DIR))


@router.post("/detect", response_model=ImageUploadResponse)
async def detect_incidents_from_image(
    file: UploadFile = File(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    address: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    db: Session = Depends(get_db)
) -> ImageUploadResponse:
    """
    Upload an image and run incident detection.
    Creates an incident record with detections.
    """
    validate_image_file(file)

    # Save original image
    image_rel_path = save_uploaded_file(file, "originals")
    image_abs_path = Path(settings.UPLOAD_DIR) / image_rel_path

    # Run detection
    cv_service = get_computer_vision_service()
    detections = cv_service.detect(str(image_abs_path))

    # Determine primary category and confidence
    primary_category = None
    primary_confidence = 0.0
    if detections:
        # Sort by confidence
        detections.sort(key=lambda d: d["confidence"], reverse=True)
        primary_category = detections[0]["class"]
        primary_confidence = detections[0]["confidence"]

    # Classify severity
    severity_classifier = get_severity_classifier()
    severity_result = severity_classifier.predict_from_incident(
        category=primary_category or "other",
        confidence=primary_confidence,
        detections=detections,
    )

    # Create incident record
    incident = Incident(
        category=primary_category or "other",
        description=description,
        severity=severity_result["severity"],
        confidence=primary_confidence,
        latitude=latitude,
        longitude=longitude,
        address=address,
        image_path=image_rel_path,
        source_type=SourceType.MODEL_DETECTED,
        is_demo=False,
    )
    db.add(incident)
    db.flush()  # Get incident ID

    # Create detection records
    detection_records = []
    for det in detections:
        detection = Detection(
            incident_id=incident.id,
            model_name=cv_service.get_model_info()["model_type"],
            model_version="1.0.0",
            predicted_class=det["class"],
            confidence=det["confidence"],
            bounding_boxes=[det["bbox"]] if det.get("bbox") else None,
            inference_time_ms=det.get("inference_time_ms"),
        )
        db.add(detection)
        detection_records.append(detection)

    db.commit()
    db.refresh(incident)

    # Annotate image
    annotated_rel_path = image_rel_path.replace("originals", "annotated").replace(
        Path(image_rel_path).suffix, f"_annotated{Path(image_rel_path).suffix}"
    )
    annotated_abs_path = Path(settings.UPLOAD_DIR) / annotated_rel_path
    annotated_abs_path.parent.mkdir(parents=True, exist_ok=True)

    cv_service.annotate_image(str(image_abs_path), detections, str(annotated_abs_path))

    # Update incident with annotated image path
    incident.annotated_image_path = annotated_rel_path
    db.commit()

    # Prepare response
    detection_reads = [
        DetectionRead.model_validate(det) for det in detection_records
    ]

    return ImageUploadResponse(
        incident_id=incident.id,
        image_path=image_rel_path,
        detection_id=detection_records[0].id if detection_records else None,
        detections=detection_reads,
    )


@router.post("/detect-batch", response_model=List[ImageUploadResponse])
async def detect_incidents_batch(
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db)
) -> List[ImageUploadResponse]:
    """
    Upload multiple images and run detection on all.
    """
    results = []
    for file in files:
        try:
            # Reuse single detection logic
            result = await detect_incidents_from_image(file, db=db)
            results.append(result)
        except HTTPException as e:
            # Continue with other files
            results.append(ImageUploadResponse(
                incident_id=-1,
                image_path="",
                detections=[],
            ))
    return results


@router.get("", response_model=PaginatedResponse)
async def list_detections(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    incident_id: Optional[int] = None,
    model_name: Optional[str] = None,
    predicted_class: Optional[str] = None,
    min_confidence: Optional[float] = Query(None, ge=0.0, le=1.0),
    db: Session = Depends(get_db)
) -> PaginatedResponse:
    """
    List detections with filtering and pagination.
    """
    query = db.query(Detection)

    if incident_id:
        query = query.filter(Detection.incident_id == incident_id)
    if model_name:
        query = query.filter(Detection.model_name.ilike(f"%{model_name}%"))
    if predicted_class:
        query = query.filter(Detection.predicted_class == predicted_class)
    if min_confidence is not None:
        query = query.filter(Detection.confidence >= min_confidence)

    query = query.order_by(desc(Detection.created_at))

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


@router.get("/{detection_id}", response_model=DetectionRead)
async def get_detection(detection_id: int, db: Session = Depends(get_db)) -> DetectionRead:
    """
    Get a single detection by ID.
    """
    detection = db.query(Detection).filter(Detection.id == detection_id).first()
    if not detection:
        raise HTTPException(status_code=404, detail="Detection not found")
    return detection


@router.get("/incident/{incident_id}", response_model=List[DetectionRead])
async def get_detections_by_incident(incident_id: int, db: Session = Depends(get_db)) -> List[DetectionRead]:
    """
    Get all detections for a specific incident.
    """
    detections = db.query(Detection).filter(Detection.incident_id == incident_id).all()
    return detections


@router.get("/stats/summary")
async def get_detection_stats(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Get detection statistics.
    """
    total = db.query(func.count(Detection.id)).scalar() or 0

    # By model
    model_stats = db.query(
        Detection.model_name,
        func.count(Detection.id),
        func.avg(Detection.confidence),
        func.avg(Detection.inference_time_ms)
    ).group_by(Detection.model_name).all()

    # By class
    class_stats = db.query(
        Detection.predicted_class,
        func.count(Detection.id),
        func.avg(Detection.confidence)
    ).group_by(Detection.predicted_class).all()

    return {
        "total_detections": total,
        "by_model": [
            {
                "model_name": m[0],
                "count": m[1],
                "avg_confidence": float(m[2]) if m[2] else 0,
                "avg_inference_time_ms": float(m[3]) if m[3] else 0,
            }
            for m in model_stats
        ],
        "by_class": [
            {
                "class": c[0],
                "count": c[1],
                "avg_confidence": float(c[2]) if c[2] else 0,
            }
            for c in class_stats
        ],
    }


@router.delete("/{detection_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_detection(detection_id: int, db: Session = Depends(get_db)):
    """
    Delete a detection record.
    """
    detection = db.query(Detection).filter(Detection.id == detection_id).first()
    if not detection:
        raise HTTPException(status_code=404, detail="Detection not found")

    db.delete(detection)
    db.commit()