from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, and_
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
import math

from app.database import get_db
from app.models import Incident, Prediction, IncidentCategory, SeverityLevel
from app.schemas import PredictionCreate, PredictionRead, PaginatedResponse
from app.services.prediction import get_risk_predictor

router = APIRouter()


@router.post("", response_model=PredictionRead, status_code=status.HTTP_201_CREATED)
async def create_prediction(prediction: PredictionCreate, db: Session = Depends(get_db)) -> PredictionRead:
    """
    Create a new risk prediction record.
    """
    db_prediction = Prediction(**prediction.model_dump())
    db.add(db_prediction)
    db.commit()
    db.refresh(db_prediction)
    return db_prediction


@router.get("", response_model=PaginatedResponse)
async def list_predictions(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    area_identifier: Optional[str] = None,
    risk_category: Optional[str] = None,
    min_risk_score: Optional[float] = Query(None, ge=0.0, le=1.0),
    max_risk_score: Optional[float] = Query(None, ge=0.0, le=1.0),
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    db: Session = Depends(get_db)
) -> PaginatedResponse:
    """
    List risk predictions with filtering and pagination.
    """
    query = db.query(Prediction)

    if area_identifier:
        query = query.filter(Prediction.area_identifier == area_identifier)
    if risk_category:
        query = query.filter(Prediction.risk_category == risk_category)
    if min_risk_score is not None:
        query = query.filter(Prediction.risk_score >= min_risk_score)
    if max_risk_score is not None:
        query = query.filter(Prediction.risk_score <= max_risk_score)
    if start_date:
        query = query.filter(Prediction.created_at >= start_date)
    if end_date:
        query = query.filter(Prediction.created_at <= end_date)

    query = query.order_by(desc(Prediction.created_at))

    total = query.count()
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


@router.get("/latest", response_model=List[PredictionRead])
async def get_latest_predictions(
    area_identifier: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db)
) -> List[PredictionRead]:
    """
    Get latest predictions, optionally filtered by area.
    """
    query = db.query(Prediction)

    if area_identifier:
        query = query.filter(Prediction.area_identifier == area_identifier)

    query = query.order_by(desc(Prediction.created_at)).limit(limit)
    return query.all()


@router.get("/area/{area_identifier}", response_model=PredictionRead)
async def get_latest_prediction_for_area(area_identifier: str, db: Session = Depends(get_db)) -> PredictionRead:
    """
    Get the most recent prediction for a specific area.
    """
    prediction = db.query(Prediction).filter(
        Prediction.area_identifier == area_identifier
    ).order_by(desc(Prediction.created_at)).first()

    if not prediction:
        raise HTTPException(status_code=404, detail="No prediction found for this area")

    return prediction


@router.get("/map", response_model=List[Dict[str, Any]])
async def get_predictions_map(
    min_lat: float = Query(..., ge=-90, le=90),
    max_lat: float = Query(..., ge=-90, le=90),
    min_lon: float = Query(..., ge=-180, le=180),
    max_lon: float = Query(..., ge=-180, le=180),
    risk_category: Optional[str] = None,
    limit: int = Query(500, ge=1, le=2000),
    db: Session = Depends(get_db)
) -> List[Dict[str, Any]]:
    """
    Get predictions as points for map display.
    """
    query = db.query(Prediction).filter(
        and_(
            Prediction.latitude >= min_lat,
            Prediction.latitude <= max_lat,
            Prediction.longitude >= min_lon,
            Prediction.longitude <= max_lon,
            Prediction.latitude.isnot(None),
            Prediction.longitude.isnot(None),
        )
    )

    if risk_category:
        query = query.filter(Prediction.risk_category == risk_category)

    predictions = query.limit(limit).all()

    return [
        {
            "area_identifier": p.area_identifier,
            "risk_score": p.risk_score,
            "risk_category": p.risk_category,
            "latitude": p.latitude,
            "longitude": p.longitude,
            "contributing_factors": p.contributing_factors,
            "model_version": p.model_version,
            "prediction_horizon": p.prediction_horizon,
            "created_at": p.created_at.isoformat() if p.created_at else None,
        }
        for p in predictions
    ]


@router.post("/generate/{area_identifier}", response_model=PredictionRead)
async def generate_prediction_for_area(
    area_identifier: str,
    latitude: Optional[float] = None,
    longitude: Optional[float] = None,
    prediction_horizon: str = "30_days",
    db: Session = Depends(get_db)
) -> PredictionRead:
    """
    Generate a new risk prediction for an area based on historical incidents.
    """
    # Get historical incidents for this area
    # For demo, we'll use a simple bounding box around the area
    # In production, you'd have proper area boundaries
    incidents = []

    if latitude and longitude:
        # Get incidents within ~1km radius
        lat_delta = 0.01  # ~1km
        lon_delta = 0.01
        incidents = db.query(Incident).filter(
            and_(
                Incident.latitude >= latitude - lat_delta,
                Incident.latitude <= latitude + lat_delta,
                Incident.longitude >= longitude - lon_delta,
                Incident.longitude <= longitude + lon_delta,
            )
        ).all()
    else:
        # Get all incidents (fallback)
        incidents = db.query(Incident).all()

    # Convert to dict format for predictor
    incidents_data = [
        {
            "category": inc.category.value,
            "severity": inc.severity.value,
            "created_at": inc.created_at.isoformat() if inc.created_at else None,
            "latitude": inc.latitude,
            "longitude": inc.longitude,
        }
        for inc in incidents
    ]

    # Area metadata (could be fetched from a separate areas table)
    area_metadata = {
        "area_km2": 1.0,
        "population_density": 5000,
        "road_length_km": 10.0,
        "avg_road_age_years": 15,
        "streetlight_density": 15,
        "drainage_coverage": 0.6,
    }

    # Generate prediction
    predictor = get_risk_predictor()
    result = predictor.predict_for_area(
        area_identifier=area_identifier,
        incidents=incidents_data,
        area_metadata=area_metadata,
        latitude=latitude,
        longitude=longitude,
        prediction_horizon=prediction_horizon,
    )

    # Save prediction
    db_prediction = Prediction(**result)
    db.add(db_prediction)
    db.commit()
    db.refresh(db_prediction)

    return db_prediction


@router.post("/generate-batch", response_model=List[PredictionRead])
async def generate_predictions_batch(
    areas: List[Dict[str, Any]],
    db: Session = Depends(get_db)
) -> List[PredictionRead]:
    """
    Generate predictions for multiple areas at once.
    Each area dict should have: area_identifier, latitude, longitude, (optional) area_metadata
    """
    results = []

    # Get all incidents once
    all_incidents = db.query(Incident).all()
    incidents_data = [
        {
            "category": inc.category.value,
            "severity": inc.severity.value,
            "created_at": inc.created_at.isoformat() if inc.created_at else None,
            "latitude": inc.latitude,
            "longitude": inc.longitude,
        }
        for inc in all_incidents
    ]

    predictor = get_risk_predictor()

    for area in areas:
        area_id = area["area_identifier"]
        latitude = area.get("latitude")
        longitude = area.get("longitude")
        area_metadata = area.get("area_metadata", {})

        # Filter incidents for this area (simple bounding box)
        if latitude and longitude:
            lat_delta = 0.01
            lon_delta = 0.01
            area_incidents = [
                inc for inc in incidents_data
                if inc["latitude"] and inc["longitude"] and
                latitude - lat_delta <= inc["latitude"] <= latitude + lat_delta and
                longitude - lon_delta <= inc["longitude"] <= longitude + lon_delta
            ]
        else:
            area_incidents = incidents_data

        result = predictor.predict_for_area(
            area_identifier=area_id,
            incidents=area_incidents,
            area_metadata=area_metadata,
            latitude=latitude,
            longitude=longitude,
        )

        db_prediction = Prediction(**result)
        db.add(db_prediction)
        results.append(db_prediction)

    db.commit()

    for r in results:
        db.refresh(r)

    return results


@router.get("/{prediction_id}", response_model=PredictionRead)
async def get_prediction(prediction_id: int, db: Session = Depends(get_db)) -> PredictionRead:
    """
    Get a single prediction by ID.
    """
    prediction = db.query(Prediction).filter(Prediction.id == prediction_id).first()
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")
    return prediction


@router.get("/stats/summary")
async def get_prediction_stats(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Get prediction statistics.
    """
    total = db.query(func.count(Prediction.id)).scalar() or 0

    # By risk category
    cat_results = db.query(
        Prediction.risk_category,
        func.count(Prediction.id),
        func.avg(Prediction.risk_score)
    ).group_by(Prediction.risk_category).all()

    # By area (top 10 highest risk)
    top_risk = db.query(Prediction).order_by(desc(Prediction.risk_score)).limit(10).all()

    return {
        "total_predictions": total,
        "by_risk_category": [
            {
                "risk_category": c[0],
                "count": c[1],
                "avg_risk_score": float(c[2]) if c[2] else 0,
            }
            for c in cat_results
        ],
        "highest_risk_areas": [
            {
                "area_identifier": p.area_identifier,
                "risk_score": p.risk_score,
                "risk_category": p.risk_category,
                "latitude": p.latitude,
                "longitude": p.longitude,
            }
            for p in top_risk
        ],
    }


@router.delete("/{prediction_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_prediction(prediction_id: int, db: Session = Depends(get_db)):
    """
    Delete a prediction record.
    """
    prediction = db.query(Prediction).filter(Prediction.id == prediction_id).first()
    if not prediction:
        raise HTTPException(status_code=404, detail="Prediction not found")

    db.delete(prediction)
    db.commit()