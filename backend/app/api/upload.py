from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
import os
import uuid
import shutil
from pathlib import Path
import csv
import io
from datetime import datetime

from app.database import get_db
from app.models import Incident, IncidentCategory, SeverityLevel, SourceType, VerificationStatus
from app.core.config import settings
from app.services.nlp import get_nlp_classifier

router = APIRouter()

# Allowed extensions
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tiff"}
ALLOWED_CSV_EXTENSIONS = {".csv"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


def validate_file(file: UploadFile, allowed_extensions: set, max_size: int = MAX_FILE_SIZE) -> None:
    """Validate uploaded file."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")

    ext = Path(file.filename).suffix.lower()
    if ext not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type. Allowed: {', '.join(allowed_extensions)}"
        )

    # Check file size
    file.file.seek(0, 2)
    size = file.file.tell()
    file.file.seek(0)

    if size > max_size:
        raise HTTPException(status_code=400, detail=f"File too large. Max size: {max_size / 1024 / 1024} MB")


def save_uploaded_file(file: UploadFile, subdir: str = "uploads") -> str:
    """Save uploaded file and return relative path."""
    ext = Path(file.filename).suffix.lower()
    unique_name = f"{uuid.uuid4().hex}{ext}"

    upload_dir = Path(settings.UPLOAD_DIR) / subdir
    upload_dir.mkdir(parents=True, exist_ok=True)

    file_path = upload_dir / unique_name

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return str(file_path.relative_to(settings.UPLOAD_DIR))


@router.post("/image", response_model=Dict[str, Any])
async def upload_image(
    file: UploadFile = File(...),
    subdir: str = Form("uploads")
) -> Dict[str, Any]:
    """
    Upload an image file.
    Returns the saved file path.
    """
    validate_file(file, ALLOWED_IMAGE_EXTENSIONS)
    rel_path = save_uploaded_file(file, subdir)
    abs_path = Path(settings.UPLOAD_DIR) / rel_path

    return {
        "filename": file.filename,
        "saved_path": rel_path,
        "absolute_path": str(abs_path),
        "size_bytes": abs_path.stat().st_size,
        "uploaded_at": datetime.utcnow().isoformat(),
    }


@router.post("/images", response_model=List[Dict[str, Any]])
async def upload_multiple_images(
    files: List[UploadFile] = File(...),
    subdir: str = Form("uploads")
) -> List[Dict[str, Any]]:
    """
    Upload multiple image files.
    """
    results = []
    for file in files:
        try:
            validate_file(file, ALLOWED_IMAGE_EXTENSIONS)
            rel_path = save_uploaded_file(file, subdir)
            abs_path = Path(settings.UPLOAD_DIR) / rel_path
            results.append({
                "filename": file.filename,
                "saved_path": rel_path,
                "absolute_path": str(abs_path),
                "size_bytes": abs_path.stat().st_size,
                "status": "success",
            })
        except HTTPException as e:
            results.append({
                "filename": file.filename,
                "status": "error",
                "error": e.detail,
            })
    return results


@router.post("/csv/incidents", response_model=Dict[str, Any])
async def upload_incidents_csv(
    file: UploadFile = File(...),
    default_category: Optional[str] = Form(None),
    default_severity: Optional[str] = Form(None),
    source_type: str = Form("imported"),
    is_demo: bool = Form(False),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Upload a CSV file with incident data and import into database.
    Expected columns: category, description, severity, latitude, longitude, address, confidence
    """
    validate_file(file, ALLOWED_CSV_EXTENSIONS)

    # Read CSV content
    content = await file.read()
    text_content = content.decode('utf-8')
    reader = csv.DictReader(io.StringIO(text_content))

    nlp = get_nlp_classifier()

    created = 0
    errors = []
    row_num = 0

    for row in reader:
        row_num += 1
        try:
            # Extract fields with defaults
            category_str = row.get("category", default_category).strip().lower() if row.get("category") else default_category
            description = row.get("description", "").strip() or None
            severity_str = row.get("severity", default_severity).strip().lower() if row.get("severity") else default_severity

            # Parse coordinates
            try:
                latitude = float(row["latitude"]) if row.get("latitude") else None
            except (ValueError, KeyError):
                latitude = None

            try:
                longitude = float(row["longitude"]) if row.get("longitude") else None
            except (ValueError, KeyError):
                longitude = None

            address = row.get("address", "").strip() or None

            try:
                confidence = float(row["confidence"]) if row.get("confidence") else None
            except (ValueError, KeyError):
                confidence = None

            # Validate category
            try:
                category = IncidentCategory(category_str) if category_str else IncidentCategory.OTHER
            except ValueError:
                # Try NLP classification from description
                if description:
                    nlp_result = nlp.classify_category(description)
                    category = IncidentCategory(nlp_result["category"])
                else:
                    category = IncidentCategory.OTHER

            # Validate severity
            try:
                severity = SeverityLevel(severity_str) if severity_str else SeverityLevel.MODERATE
            except ValueError:
                severity = SeverityLevel.MODERATE

            # Validate coordinates
            if latitude is not None and not (-90 <= latitude <= 90):
                latitude = None
            if longitude is not None and not (-180 <= longitude <= 180):
                longitude = None

            # Create incident
            incident = Incident(
                category=category,
                description=description,
                severity=severity,
                confidence=confidence,
                latitude=latitude,
                longitude=longitude,
                address=address,
                source_type=SourceType(source_type),
                is_demo=is_demo,
                verification_status=VerificationStatus.UNVERIFIED,
            )
            db.add(incident)
            created += 1

        except Exception as e:
            errors.append({"row": row_num, "error": str(e), "data": row})

    db.commit()

    return {
        "filename": file.filename,
        "total_rows": row_num,
        "created": created,
        "errors": len(errors),
        "error_details": errors[:10],  # Limit error details
    }


@router.get("/info")
async def get_upload_info() -> Dict[str, Any]:
    """
    Get upload configuration info.
    """
    return {
        "max_file_size_mb": MAX_FILE_SIZE / 1024 / 1024,
        "allowed_image_extensions": list(ALLOWED_IMAGE_EXTENSIONS),
        "allowed_csv_extensions": list(ALLOWED_CSV_EXTENSIONS),
        "upload_directory": settings.UPLOAD_DIR,
    }