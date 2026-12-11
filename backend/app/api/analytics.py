from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, and_, extract, case
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
from collections import defaultdict

from app.database import get_db
from app.models import Incident, Detection, Prediction, IncidentCategory, SeverityLevel, SourceType

router = APIRouter()


@router.get("/overview")
async def get_analytics_overview(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Get overview analytics for the dashboard.
    """
    start_date = datetime.utcnow() - timedelta(days=days)

    # Total incidents in period
    total_incidents = db.query(func.count(Incident.id)).filter(
        Incident.created_at >= start_date
    ).scalar() or 0

    # Incidents by category
    cat_results = db.query(
        Incident.category,
        func.count(Incident.id)
    ).filter(
        Incident.created_at >= start_date
    ).group_by(Incident.category).all()

    incidents_by_category = {cat.value: count for cat, count in cat_results}

    # Incidents by severity
    sev_results = db.query(
        Incident.severity,
        func.count(Incident.id)
    ).filter(
        Incident.created_at >= start_date
    ).group_by(Incident.severity).all()

    incidents_by_severity = {sev.value: count for sev, count in sev_results}

    # Incidents by source
    src_results = db.query(
        Incident.source_type,
        func.count(Incident.id)
    ).filter(
        Incident.created_at >= start_date
    ).group_by(Incident.source_type).all()

    incidents_by_source = {src.value: count for src, count in src_results}

    # Daily trend
    daily_results = db.query(
        func.date(Incident.created_at).label("date"),
        func.count(Incident.id).label("count")
    ).filter(
        Incident.created_at >= start_date
    ).group_by(func.date(Incident.created_at)).order_by(func.date(Incident.created_at)).all()

    daily_trend = [
        {"date": str(r.date), "count": r.count}
        for r in daily_results
    ]

    # Weekly trend
    weekly_results = db.query(
        func.strftime('%Y-%W', Incident.created_at).label("week"),
        func.count(Incident.id).label("count")
    ).filter(
        Incident.created_at >= start_date
    ).group_by(func.strftime('%Y-%W', Incident.created_at)).order_by(func.strftime('%Y-%W', Incident.created_at)).all()

    weekly_trend = [
        {"week": r.week, "count": r.count}
        for r in weekly_results
    ]

    # Top categories by severity
    severity_by_category = db.query(
        Incident.category,
        Incident.severity,
        func.count(Incident.id)
    ).filter(
        Incident.created_at >= start_date
    ).group_by(Incident.category, Incident.severity).all()

    severity_matrix = defaultdict(lambda: defaultdict(int))
    for cat, sev, count in severity_by_category:
        severity_matrix[cat.value][sev.value] = count

    # Detection stats
    total_detections = db.query(func.count(Detection.id)).join(Incident).filter(
        Incident.created_at >= start_date
    ).scalar() or 0

    avg_confidence = db.query(func.avg(Detection.confidence)).join(Incident).filter(
        Incident.created_at >= start_date
    ).scalar() or 0

    # Model performance
    model_stats = db.query(
        Detection.model_name,
        func.count(Detection.id),
        func.avg(Detection.confidence),
        func.avg(Detection.inference_time_ms)
    ).join(Incident).filter(
        Incident.created_at >= start_date
    ).group_by(Detection.model_name).all()

    model_performance = [
        {
            "model": m[0],
            "detections": m[1],
            "avg_confidence": float(m[2]) if m[2] else 0,
            "avg_inference_ms": float(m[3]) if m[3] else 0,
        }
        for m in model_stats
    ]

    return {
        "period_days": days,
        "total_incidents": total_incidents,
        "total_detections": total_detections,
        "avg_detection_confidence": float(avg_confidence),
        "incidents_by_category": incidents_by_category,
        "incidents_by_severity": incidents_by_severity,
        "incidents_by_source": incidents_by_source,
        "daily_trend": daily_trend,
        "weekly_trend": weekly_trend,
        "severity_by_category": dict(severity_matrix),
        "model_performance": model_performance,
    }


@router.get("/trends")
async def get_trends(
    days: int = Query(90, ge=7, le=365),
    granularity: str = Query("daily", pattern="^(daily|weekly|monthly)$"),
    category: Optional[IncidentCategory] = None,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Get incident trends over time.
    """
    start_date = datetime.utcnow() - timedelta(days=days)

    query = db.query(Incident).filter(Incident.created_at >= start_date)

    if category:
        query = query.filter(Incident.category == category)

    incidents = query.all()

    # Group by time period
    if granularity == "daily":
        groups = defaultdict(lambda: defaultdict(int))
        for inc in incidents:
            date_key = inc.created_at.date().isoformat()
            groups[date_key][inc.category.value] += 1
            groups[date_key]["total"] += 1
    elif granularity == "weekly":
        groups = defaultdict(lambda: defaultdict(int))
        for inc in incidents:
            week_key = inc.created_at.strftime('%Y-%W')
            groups[week_key][inc.category.value] += 1
            groups[week_key]["total"] += 1
    else:  # monthly
        groups = defaultdict(lambda: defaultdict(int))
        for inc in incidents:
            month_key = inc.created_at.strftime('%Y-%m')
            groups[month_key][inc.category.value] += 1
            groups[month_key]["total"] += 1

    # Convert to time series format
    all_categories = set()
    for g in groups.values():
        all_categories.update(g.keys())
    all_categories.discard("total")

    time_series = []
    for period in sorted(groups.keys()):
        point = {"period": period, "total": groups[period].get("total", 0)}
        for cat in sorted(all_categories):
            point[cat] = groups[period].get(cat, 0)
        time_series.append(point)

    return {
        "granularity": granularity,
        "period_days": days,
        "categories": sorted(list(all_categories)),
        "time_series": time_series,
    }


@router.get("/hotspots")
async def get_hotspots(
    days: int = Query(30, ge=1, le=365),
    min_incidents: int = Query(3, ge=1),
    grid_size: float = Query(0.01, ge=0.001, le=0.1),  # ~1km grid
    db: Session = Depends(get_db)
) -> List[Dict[str, Any]]:
    """
    Identify incident hotspots using grid-based clustering.
    """
    start_date = datetime.utcnow() - timedelta(days=days)

    incidents = db.query(Incident).filter(
        and_(
            Incident.created_at >= start_date,
            Incident.latitude.isnot(None),
            Incident.longitude.isnot(None),
        )
    ).all()

    # Grid-based clustering
    grid_counts = defaultdict(lambda: {"count": 0, "categories": defaultdict(int), "severities": defaultdict(int), "lats": [], "lons": []})

    for inc in incidents:
        grid_lat = round(inc.latitude / grid_size) * grid_size
        grid_lon = round(inc.longitude / grid_size) * grid_size
        key = (grid_lat, grid_lon)

        grid_counts[key]["count"] += 1
        grid_counts[key]["categories"][inc.category.value] += 1
        grid_counts[key]["severities"][inc.severity.value] += 1
        grid_counts[key]["lats"].append(inc.latitude)
        grid_counts[key]["lons"].append(inc.longitude)

    # Filter by minimum incidents and compute centroids
    hotspots = []
    for (grid_lat, grid_lon), data in grid_counts.items():
        if data["count"] >= min_incidents:
            avg_lat = sum(data["lats"]) / len(data["lats"])
            avg_lon = sum(data["lons"]) / len(data["lons"])

            # Determine dominant category and severity
            top_category = max(data["categories"].items(), key=lambda x: x[1])[0] if data["categories"] else "unknown"
            top_severity = max(data["severities"].items(), key=lambda x: x[1])[0] if data["severities"] else "unknown"

            hotspots.append({
                "latitude": avg_lat,
                "longitude": avg_lon,
                "incident_count": data["count"],
                "dominant_category": top_category,
                "dominant_severity": top_severity,
                "categories": dict(data["categories"]),
                "severities": dict(data["severities"]),
            })

    # Sort by incident count descending
    hotspots.sort(key=lambda h: h["incident_count"], reverse=True)

    return hotspots[:50]  # Top 50 hotspots


@router.get("/categories/distribution")
async def get_category_distribution(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Get detailed category distribution with severity breakdown.
    """
    start_date = datetime.utcnow() - timedelta(days=days)

    results = db.query(
        Incident.category,
        Incident.severity,
        func.count(Incident.id),
        func.avg(Incident.confidence)
    ).filter(
        Incident.created_at >= start_date
    ).group_by(Incident.category, Incident.severity).all()

    distribution = {}
    for cat, sev, count, avg_conf in results:
        if cat.value not in distribution:
            distribution[cat.value] = {
                "total": 0,
                "by_severity": {},
                "avg_confidence": 0,
            }
        distribution[cat.value]["by_severity"][sev.value] = count
        distribution[cat.value]["total"] += count
        if avg_conf:
            distribution[cat.value]["avg_confidence"] = float(avg_conf)

    return {
        "period_days": days,
        "distribution": distribution,
    }


@router.get("/severity/analysis")
async def get_severity_analysis(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Analyze severity patterns.
    """
    start_date = datetime.utcnow() - timedelta(days=days)

    # Severity distribution
    sev_dist = db.query(
        Incident.severity,
        func.count(Incident.id)
    ).filter(
        Incident.created_at >= start_date
    ).group_by(Incident.severity).all()

    severity_distribution = {sev.value: count for sev, count in sev_dist}

    # Severity by category
    sev_by_cat = db.query(
        Incident.category,
        Incident.severity,
        func.count(Incident.id)
    ).filter(
        Incident.created_at >= start_date
    ).group_by(Incident.category, Incident.severity).all()

    severity_by_category = {}
    for cat, sev, count in sev_by_cat:
        if cat.value not in severity_by_category:
            severity_by_category[cat.value] = {}
        severity_by_category[cat.value][sev.value] = count

    # Average confidence by severity
    conf_by_sev = db.query(
        Incident.severity,
        func.avg(Incident.confidence)
    ).filter(
        and_(
            Incident.created_at >= start_date,
            Incident.confidence.isnot(None)
        )
    ).group_by(Incident.severity).all()

    avg_confidence_by_severity = {sev.value: float(conf) if conf else 0 for sev, conf in conf_by_sev}

    # Source type by severity
    src_by_sev = db.query(
        Incident.source_type,
        Incident.severity,
        func.count(Incident.id)
    ).filter(
        Incident.created_at >= start_date
    ).group_by(Incident.source_type, Incident.severity).all()

    source_by_severity = {}
    for src, sev, count in src_by_sev:
        if src.value not in source_by_severity:
            source_by_severity[src.value] = {}
        source_by_severity[src.value][sev.value] = count

    return {
        "period_days": days,
        "severity_distribution": severity_distribution,
        "severity_by_category": severity_by_category,
        "avg_confidence_by_severity": avg_confidence_by_severity,
        "source_by_severity": source_by_severity,
    }


@router.get("/models/performance")
async def get_model_performance(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Get ML model performance metrics.
    """
    start_date = datetime.utcnow() - timedelta(days=days)

    # Detection model stats
    det_stats = db.query(
        Detection.model_name,
        func.count(Detection.id).label("total"),
        func.avg(Detection.confidence).label("avg_conf"),
        func.min(Detection.confidence).label("min_conf"),
        func.max(Detection.confidence).label("max_conf"),
        func.avg(Detection.inference_time_ms).label("avg_time"),
    ).join(Incident).filter(
        Incident.created_at >= start_date
    ).group_by(Detection.model_name).all()

    detection_models = [
        {
            "model": s.model_name,
            "total_detections": s.total,
            "avg_confidence": float(s.avg_conf) if s.avg_conf else 0,
            "min_confidence": float(s.min_conf) if s.min_conf else 0,
            "max_confidence": float(s.max_conf) if s.max_conf else 0,
            "avg_inference_time_ms": float(s.avg_time) if s.avg_time else 0,
        }
        for s in det_stats
    ]

    # Class-wise performance
    class_stats = db.query(
        Detection.predicted_class,
        func.count(Detection.id).label("total"),
        func.avg(Detection.confidence).label("avg_conf"),
    ).join(Incident).filter(
        Incident.created_at >= start_date
    ).group_by(Detection.predicted_class).all()

    class_performance = [
        {
            "class": s.predicted_class,
            "detections": s.total,
            "avg_confidence": float(s.avg_conf) if s.avg_conf else 0,
        }
        for s in class_stats
    ]

    # Confidence distribution
    conf_bins = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0]
    conf_dist = {}
    for i in range(len(conf_bins) - 1):
        low, high = conf_bins[i], conf_bins[i + 1]
        count = db.query(func.count(Detection.id)).join(Incident).filter(
            and_(
                Incident.created_at >= start_date,
                Detection.confidence >= low,
                Detection.confidence < high if high < 1.0 else Detection.confidence <= high,
            )
        ).scalar() or 0
        conf_dist[f"{low:.1f}-{high:.1f}"] = count

    return {
        "period_days": days,
        "detection_models": detection_models,
        "class_performance": class_performance,
        "confidence_distribution": conf_dist,
    }


@router.get("/predictions/accuracy")
async def get_prediction_accuracy(
    days: int = Query(90, ge=30, le=365),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Analyze prediction accuracy by comparing predictions with actual incidents.
    This is a simplified version - in production you'd track this more carefully.
    """
    # Get predictions from the period
    pred_start = datetime.utcnow() - timedelta(days=days)
    predictions = db.query(Prediction).filter(
        Prediction.created_at >= pred_start
    ).all()

    if not predictions:
        return {
            "period_days": days,
            "message": "No predictions in period",
            "accuracy_metrics": None,
        }

    # For each prediction, check if incidents occurred in the area during prediction horizon
    # This is a placeholder - real implementation would need area boundaries
    total_predictions = len(predictions)
    high_risk_predictions = sum(1 for p in predictions if p.risk_category == "high")
    moderate_risk_predictions = sum(1 for p in predictions if p.risk_category == "moderate")
    low_risk_predictions = sum(1 for p in predictions if p.risk_category == "low")

    avg_risk_score = sum(p.risk_score for p in predictions) / total_predictions

    return {
        "period_days": days,
        "total_predictions": total_predictions,
        "risk_category_distribution": {
            "high": high_risk_predictions,
            "moderate": moderate_risk_predictions,
            "low": low_risk_predictions,
        },
        "average_risk_score": avg_risk_score,
        "note": "Full accuracy tracking requires prediction verification workflow",
    }


@router.get("/export/csv")
async def export_incidents_csv(
    days: int = Query(30, ge=1, le=365),
    category: Optional[IncidentCategory] = None,
    severity: Optional[SeverityLevel] = None,
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Export incidents to CSV format (returns data, frontend handles download).
    """
    start_date = datetime.utcnow() - timedelta(days=days)

    query = db.query(Incident).filter(Incident.created_at >= start_date)

    if category:
        query = query.filter(Incident.category == category)
    if severity:
        query = query.filter(Incident.severity == severity)

    incidents = query.order_by(Incident.created_at.desc()).all()

    # Convert to list of dicts for CSV
    headers = [
        "id", "category", "description", "severity", "confidence",
        "latitude", "longitude", "address", "source_type",
        "verification_status", "is_demo", "created_at", "updated_at"
    ]

    rows = []
    for inc in incidents:
        rows.append({
            "id": inc.id,
            "category": inc.category.value,
            "description": inc.description or "",
            "severity": inc.severity.value,
            "confidence": inc.confidence or "",
            "latitude": inc.latitude or "",
            "longitude": inc.longitude or "",
            "address": inc.address or "",
            "source_type": inc.source_type.value,
            "verification_status": inc.verification_status.value,
            "is_demo": inc.is_demo,
            "created_at": inc.created_at.isoformat() if inc.created_at else "",
            "updated_at": inc.updated_at.isoformat() if inc.updated_at else "",
        })

    return {
        "headers": headers,
        "rows": rows,
        "total_rows": len(rows),
        "filename": f"nagarlens_incidents_{datetime.utcnow().strftime('%Y%m%d')}.csv",
    }