from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, and_, or_
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
import math

from app.database import get_db
from app.models import Incident, Detection, IncidentCategory, SeverityLevel, SourceType, VerificationStatus
from app.schemas import (
    IncidentCreate, IncidentUpdate, IncidentRead, IncidentWithDetections,
    PaginatedResponse, StatisticsResponse, MapBounds, GeoJSONFeature, GeoJSONFeatureCollection
)
from app.services.computer_vision import get_computer_vision_service
from app.services.severity import get_severity_classifier
from app.services.nlp import get_nlp_classifier

router = APIRouter()


@router.post("", response_model=IncidentRead, status_code=status.HTTP_201_CREATED)
async def create_incident(incident: IncidentCreate, db: Session = Depends(get_db)) -> IncidentRead:
    """
    Create a new incident report.
    Automatically classifies severity and category if not provided.
    """
    db_incident = Incident(**incident.model_dump())
    db.add(db_incident)
    db.commit()
    db.refresh(db_incident)
    return db_incident


@router.get("", response_model=PaginatedResponse)
async def list_incidents(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    category: Optional[IncidentCategory] = None,
    severity: Optional[SeverityLevel] = None,
    source_type: Optional[SourceType] = None,
    verification_status: Optional[VerificationStatus] = None,
    is_demo: Optional[bool] = None,
    min_lat: Optional[float] = None,
    max_lat: Optional[float] = None,
    min_lon: Optional[float] = None,
    max_lon: Optional[float] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    search: Optional[str] = None,
    sort_by: str = Query("created_at", pattern="^(created_at|severity|category)$"),
    sort_order: str = Query("desc", pattern="^(asc|desc)$"),
    db: Session = Depends(get_db)
) -> PaginatedResponse:
    """
    List incidents with filtering, pagination, and sorting.
    """
    query = db.query(Incident)

    # Apply filters
    if category:
        query = query.filter(Incident.category == category)
    if severity:
        query = query.filter(Incident.severity == severity)
    if source_type:
        query = query.filter(Incident.source_type == source_type)
    if verification_status:
        query = query.filter(Incident.verification_status == verification_status)
    if is_demo is not None:
        query = query.filter(Incident.is_demo == is_demo)
    if min_lat is not None:
        query = query.filter(Incident.latitude >= min_lat)
    if max_lat is not None:
        query = query.filter(Incident.latitude <= max_lat)
    if min_lon is not None:
        query = query.filter(Incident.longitude >= min_lon)
    if max_lon is not None:
        query = query.filter(Incident.longitude <= max_lon)
    if start_date:
        query = query.filter(Incident.created_at >= start_date)
    if end_date:
        query = query.filter(Incident.created_at <= end_date)
    if search:
        query = query.filter(
            or_(
                Incident.description.ilike(f"%{search}%"),
                Incident.address.ilike(f"%{search}%"),
            )
        )

    # Apply sorting
    sort_column = getattr(Incident, sort_by)
    if sort_order == "desc":
        query = query.order_by(desc(sort_column))
    else:
        query = query.order_by(sort_column)

    # Get total count
    total = query.count()

    # Apply pagination
    offset = (page - 1) * page_size
    items = query.offset(offset).limit(page_size).all()

    total_pages = math.ceil(total / page_size) if total > 0 else 1

    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/statistics", response_model=StatisticsResponse)
async def get_statistics(db: Session = Depends(get_db)) -> StatisticsResponse:
    """
    Get incident statistics for dashboard.
    """
    total = db.query(func.count(Incident.id)).scalar() or 0

    # By category
    cat_results = db.query(Incident.category, func.count(Incident.id)).group_by(Incident.category).all()
    incidents_by_category = {cat.value: count for cat, count in cat_results}

    # By severity
    sev_results = db.query(Incident.severity, func.count(Incident.id)).group_by(Incident.severity).all()
    incidents_by_severity = {sev.value: count for sev, count in sev_results}

    # By source
    src_results = db.query(Incident.source_type, func.count(Incident.id)).group_by(Incident.source_type).all()
    incidents_by_source = {src.value: count for src, count in src_results}

    # Verification status
    verified = db.query(func.count(Incident.id)).filter(Incident.verification_status == VerificationStatus.VERIFIED).scalar() or 0
    unverified = db.query(func.count(Incident.id)).filter(Incident.verification_status == VerificationStatus.UNVERIFIED).scalar() or 0
    rejected = db.query(func.count(Incident.id)).filter(Incident.verification_status == VerificationStatus.REJECTED).scalar() or 0

    # Demo count
    demo_count = db.query(func.count(Incident.id)).filter(Incident.is_demo == True).scalar() or 0

    # Recent 24h
    recent_24h = db.query(func.count(Incident.id)).filter(
        Incident.created_at >= datetime.utcnow() - timedelta(hours=24)
    ).scalar() or 0

    return StatisticsResponse(
        total_incidents=total,
        incidents_by_category=incidents_by_category,
        incidents_by_severity=incidents_by_severity,
        incidents_by_source=incidents_by_source,
        verified_count=verified,
        unverified_count=unverified,
        demo_count=demo_count,
        recent_incidents_24h=recent_24h,
    )


@router.get("/map", response_model=GeoJSONFeatureCollection)
async def get_incidents_map(
    min_lat: float = Query(..., ge=-90, le=90),
    max_lat: float = Query(..., ge=-90, le=90),
    min_lon: float = Query(..., ge=-180, le=180),
    max_lon: float = Query(..., ge=-180, le=180),
    category: Optional[IncidentCategory] = None,
    severity: Optional[SeverityLevel] = None,
    limit: int = Query(1000, ge=1, le=5000),
    db: Session = Depends(get_db)
) -> GeoJSONFeatureCollection:
    """
    Get incidents as GeoJSON FeatureCollection for map display.
    Supports bounding box filtering for viewport-based loading.
    """
    query = db.query(Incident).filter(
        and_(
            Incident.latitude >= min_lat,
            Incident.latitude <= max_lat,
            Incident.longitude >= min_lon,
            Incident.longitude <= max_lon,
            Incident.latitude.isnot(None),
            Incident.longitude.isnot(None),
        )
    )

    if category:
        query = query.filter(Incident.category == category)
    if severity:
        query = query.filter(Incident.severity == severity)

    incidents = query.limit(limit).all()

    features = []
    for inc in incidents:
        feature = GeoJSONFeature(
            geometry={
                "type": "Point",
                "coordinates": [inc.longitude, inc.latitude]
            },
            properties={
                "id": inc.id,
                "category": inc.category.value,
                "severity": inc.severity.value,
                "confidence": inc.confidence,
                "description": inc.description,
                "address": inc.address,
                "source_type": inc.source_type.value,
                "verification_status": inc.verification_status.value,
                "is_demo": inc.is_demo,
                "created_at": inc.created_at.isoformat() if inc.created_at else None,
                "image_path": inc.image_path,
            }
        )
        features.append(feature)

    return GeoJSONFeatureCollection(features=features)


@router.get("/heatmap", response_model=List[Dict[str, Any]])
async def get_incidents_heatmap(
    min_lat: float = Query(..., ge=-90, le=90),
    max_lat: float = Query(..., ge=-90, le=90),
    min_lon: float = Query(..., ge=-180, le=180),
    max_lon: float = Query(..., ge=-180, le=180),
    category: Optional[IncidentCategory] = None,
    radius: int = Query(20, ge=5, le=100),
    db: Session = Depends(get_db)
) -> List[Dict[str, Any]]:
    """
    Get incidents aggregated for heatmap display.
    Returns points with intensity weights.
    """
    query = db.query(Incident).filter(
        and_(
            Incident.latitude >= min_lat,
            Incident.latitude <= max_lat,
            Incident.longitude >= min_lon,
            Incident.longitude <= max_lon,
            Incident.latitude.isnot(None),
            Incident.longitude.isnot(None),
        )
    )

    if category:
        query = query.filter(Incident.category == category)

    incidents = query.all()

    # Weight by severity
    severity_weights = {
        "low": 0.3,
        "moderate": 0.5,
        "high": 0.8,
        "critical": 1.0,
    }

    heatmap_data = []
    for inc in incidents:
        weight = severity_weights.get(inc.severity.value, 0.5)
        if inc.confidence:
            weight *= inc.confidence
        heatmap_data.append({
            "lat": inc.latitude,
            "lng": inc.longitude,
            "weight": weight,
            "category": inc.category.value,
            "severity": inc.severity.value,
        })

    return heatmap_data


@router.get("/{incident_id}", response_model=IncidentWithDetections)
async def get_incident(incident_id: int, db: Session = Depends(get_db)) -> IncidentWithDetections:
    """
    Get a single incident by ID with its detections.
    """
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    return incident


@router.patch("/{incident_id}", response_model=IncidentRead)
async def update_incident(
    incident_id: int,
    incident_update: IncidentUpdate,
    db: Session = Depends(get_db)
) -> IncidentRead:
    """
    Update an incident.
    """
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    update_data = incident_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(incident, field, value)

    db.commit()
    db.refresh(incident)
    return incident


@router.delete("/{incident_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_incident(incident_id: int, db: Session = Depends(get_db)):
    """
    Delete an incident.
    """
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    db.delete(incident)
    db.commit()


@router.post("/{incident_id}/verify", response_model=IncidentRead)
async def verify_incident(incident_id: int, db: Session = Depends(get_db)) -> IncidentRead:
    """
    Mark an incident as verified.
    """
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    incident.verification_status = VerificationStatus.VERIFIED
    db.commit()
    db.refresh(incident)
    return incident


@router.post("/{incident_id}/reject", response_model=IncidentRead)
async def reject_incident(incident_id: int, db: Session = Depends(get_db)) -> IncidentRead:
    """
    Mark an incident as rejected.
    """
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    incident.verification_status = VerificationStatus.REJECTED
    db.commit()
    db.refresh(incident)
    return incident


@router.post("/analyze-text")
async def analyze_incident_text(text: str) -> Dict[str, Any]:
    """
    Analyze incident description text using NLP.
    Returns suggested category, urgency, and extracted entities.
    """
    nlp = get_nlp_classifier()
    result = nlp.analyze_text(text)
    return result