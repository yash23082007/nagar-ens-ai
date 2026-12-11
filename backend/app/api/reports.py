"""
Reports API - Generate and manage analytical reports.
"""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, desc, and_
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
import io
import csv
import json

from app.database import get_db
from app.models import Incident, Detection, Prediction, Model as ModelDB, Dataset, Report
from app.schemas import PaginatedResponse
from app.services.prediction import get_risk_predictor
from app.services.severity import get_severity_classifier

router = APIRouter()


@router.post("/generate")
async def generate_report(
    title: str,
    type: str = "analytics",
    format: str = "pdf",
    filters: Optional[Dict[str, Any]] = None,
    include_charts: bool = True,
    include_raw_data: bool = False,
    db: Session = Depends(get_db)
):
    """
    Generate a report in PDF, CSV, or GeoJSON format.
    """
    # Validate format
    if format not in ["pdf", "csv", "geojson"]:
        raise HTTPException(status_code=400, detail="Format must be pdf, csv, or geojson")

    # Validate type
    valid_types = ["analytics", "incidents", "detections", "predictions", "risk", "custom"]
    if type not in valid_types:
        raise HTTPException(status_code=400, detail=f"Type must be one of: {valid_types}")

    # Parse date filters
    start_date = None
    end_date = None
    if filters:
        if filters.get("start_date"):
            try:
                start_date = datetime.fromisoformat(filters["start_date"])
            except ValueError:
                pass
        if filters.get("end_date"):
            try:
                end_date = datetime.fromisoformat(filters["end_date"])
            except ValueError:
                pass

    # Generate report based on type
    if format == "csv":
        return await _generate_csv_report(type, filters, start_date, end_date, db)
    elif format == "geojson":
        return await _generate_geojson_report(type, filters, start_date, end_date, db)
    else:  # pdf
        return await _generate_pdf_report(title, type, filters, include_charts, include_raw_data, start_date, end_date, db)


async def _generate_csv_report(
    type: str,
    filters: Optional[Dict[str, Any]],
    start_date: Optional[datetime],
    end_date: Optional[datetime],
    db: Session
):
    """Generate CSV report."""
    output = io.StringIO()
    writer = csv.writer(output)

    if type == "incidents":
        query = db.query(Incident)
        if start_date:
            query = query.filter(Incident.created_at >= start_date)
        if end_date:
            query = query.filter(Incident.created_at <= end_date)
        if filters and filters.get("categories"):
            cats = [c.strip() for c in filters["categories"].split(",")]
            query = query.filter(Incident.category.in_(cats))
        if filters and filters.get("severities"):
            sevs = [s.strip() for s in filters["severities"].split(",")]
            query = query.filter(Incident.severity.in_(sevs))
        if filters and filters.get("zones"):
            zones = [z.strip() for z in filters["zones"].split(",")]
            query = query.filter(Incident.zone_id.in_(zones))

        incidents = query.order_by(Incident.created_at.desc()).all()

        writer.writerow([
            "id", "category", "description", "severity", "confidence",
            "latitude", "longitude", "address", "source_type",
            "verification_status", "zone_id", "is_demo", "created_at", "updated_at"
        ])

        for inc in incidents:
            writer.writerow([
                inc.id, inc.category.value, inc.description or "", inc.severity.value,
                inc.confidence or "", inc.latitude or "", inc.longitude or "",
                inc.address or "", inc.source_type.value,
                inc.verification_status.value, inc.zone_id or "", inc.is_demo,
                inc.created_at.isoformat() if inc.created_at else "",
                inc.updated_at.isoformat() if inc.updated_at else ""
            ])

    elif type == "detections":
        query = db.query(Detection).join(Incident)
        if start_date:
            query = query.filter(Incident.created_at >= start_date)
        if end_date:
            query = query.filter(Incident.created_at <= end_date)

        detections = query.order_by(Detection.created_at.desc()).all()

        writer.writerow([
            "id", "incident_id", "model_name", "model_version", "predicted_class",
            "confidence", "inference_time_ms", "bounding_boxes", "created_at"
        ])

        for det in detections:
            writer.writerow([
                det.id, det.incident_id, det.model_name, det.model_version or "",
                det.predicted_class, det.confidence, det.inference_time_ms or "",
                json.dumps(det.bounding_boxes) if det.bounding_boxes else "",
                det.created_at.isoformat() if det.created_at else ""
            ])

    elif type == "predictions":
        query = db.query(Prediction)
        if start_date:
            query = query.filter(Prediction.created_at >= start_date)
        if end_date:
            query = query.filter(Prediction.created_at <= end_date)

        predictions = query.order_by(Prediction.created_at.desc()).all()

        writer.writerow([
            "id", "zone_id", "zone_name", "latitude", "longitude",
            "risk_score", "risk_category", "model_version", "prediction_horizon",
            "contributing_factors", "created_at"
        ])

        for pred in predictions:
            writer.writerow([
                pred.id, pred.zone_id, pred.zone_name, pred.latitude or "",
                pred.longitude or "", pred.risk_score, pred.risk_category,
                pred.model_version or "", pred.prediction_horizon or "",
                json.dumps(pred.contributing_factors) if pred.contributing_factors else "",
                pred.created_at.isoformat() if pred.created_at else ""
            ])

    elif type == "risk":
        # Generate risk summary by zone
        query = db.query(Prediction)
        if start_date:
            query = query.filter(Prediction.created_at >= start_date)
        if end_date:
            query = query.filter(Prediction.created_at <= end_date)

        predictions = query.all()

        writer.writerow([
            "zone_id", "zone_name", "avg_risk_score", "max_risk_score",
            "min_risk_score", "prediction_count", "high_risk_count",
            "moderate_risk_count", "low_risk_count"
        ])

        # Group by zone
        zone_stats = {}
        for pred in predictions:
            if pred.zone_id not in zone_stats:
                zone_stats[pred.zone_id] = {
                    "zone_name": pred.zone_name,
                    "scores": [],
                    "categories": {"high": 0, "moderate": 0, "low": 0}
                }
            zone_stats[pred.zone_id]["scores"].append(pred.risk_score)
            zone_stats[pred.zone_id]["categories"][pred.risk_category] += 1

        for zone_id, stats in zone_stats.items():
            scores = stats["scores"]
            writer.writerow([
                zone_id, stats["zone_name"], sum(scores)/len(scores),
                max(scores), min(scores), len(scores),
                stats["categories"]["high"], stats["categories"]["moderate"],
                stats["categories"]["low"]
            ])

    elif type == "analytics":
        # Analytics summary CSV
        # Incidents by category
        cat_results = db.query(Incident.category, func.count(Incident.id))
        if start_date:
            cat_results = cat_results.filter(Incident.created_at >= start_date)
        if end_date:
            cat_results = cat_results.filter(Incident.created_at <= end_date)
        cat_results = cat_results.group_by(Incident.category).all()

        writer.writerow(["Metric", "Value"])
        writer.writerow(["Report Type", "Analytics Summary"])
        writer.writerow(["Generated At", datetime.utcnow().isoformat()])
        writer.writerow(["Period Start", start_date.isoformat() if start_date else ""])
        writer.writerow(["Period End", end_date.isoformat() if end_date else ""])
        writer.writerow([])
        writer.writerow(["Category", "Incident Count"])

        for cat, count in cat_results:
            writer.writerow([cat.value, count])

        # Incidents by severity
        sev_results = db.query(Incident.severity, func.count(Incident.id))
        if start_date:
            sev_results = sev_results.filter(Incident.created_at >= start_date)
        if end_date:
            sev_results = sev_results.filter(Incident.created_at <= end_date)
        sev_results = sev_results.group_by(Incident.severity).all()

        writer.writerow([])
        writer.writerow(["Severity", "Incident Count"])
        for sev, count in sev_results:
            writer.writerow([sev.value, count])

    output.seek(0)
    return StreamingResponse(
        io.BytesIO(output.getvalue().encode("utf-8")),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=nagarlens_{type}_{datetime.utcnow().strftime('%Y%m%d')}.csv"}
    )


async def _generate_geojson_report(
    type: str,
    filters: Optional[Dict[str, Any]],
    start_date: Optional[datetime],
    end_date: Optional[datetime],
    db: Session
):
    """Generate GeoJSON report."""
    features = []

    if type in ["incidents", "all"]:
        query = db.query(Incident).filter(
            and_(
                Incident.latitude.isnot(None),
                Incident.longitude.isnot(None)
            )
        )
        if start_date:
            query = query.filter(Incident.created_at >= start_date)
        if end_date:
            query = query.filter(Incident.created_at <= end_date)

        incidents = query.all()

        for inc in incidents:
            features.append({
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [inc.longitude, inc.latitude]
                },
                "properties": {
                    "id": inc.id,
                    "category": inc.category.value,
                    "description": inc.description,
                    "severity": inc.severity.value,
                    "confidence": inc.confidence,
                    "address": inc.address,
                    "source_type": inc.source_type.value,
                    "verification_status": inc.verification_status.value,
                    "zone_id": inc.zone_id,
                    "is_demo": inc.is_demo,
                    "created_at": inc.created_at.isoformat() if inc.created_at else None,
                }
            })

    geojson = {
        "type": "FeatureCollection",
        "features": features
    }

    return StreamingResponse(
        io.BytesIO(json.dumps(geojson, indent=2).encode("utf-8")),
        media_type="application/geo+json",
        headers={"Content-Disposition": f"attachment; filename=nagarlens_{type}_{datetime.utcnow().strftime('%Y%m%d')}.geojson"}
    )


async def _generate_pdf_report(
    title: str,
    type: str,
    filters: Optional[Dict[str, Any]],
    include_charts: bool,
    include_raw_data: bool,
    start_date: Optional[datetime],
    end_date: Optional[datetime],
    db: Session
):
    """Generate PDF report (placeholder - returns HTML that can be printed to PDF)."""
    # In a real implementation, you'd use weasyprint, reportlab, or similar
    # For now, return a well-formatted HTML that can be printed to PDF

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <title>{title}</title>
        <style>
            body {{ font-family: Arial, sans-serif; margin: 40px; color: #333; }}
            h1 {{ color: #245C48; border-bottom: 2px solid #245C48; padding-bottom: 10px; }}
            h2 {{ color: #245C48; margin-top: 30px; }}
            table {{ width: 100%; border-collapse: collapse; margin: 20px 0; }}
            th, td {{ border: 1px solid #ddd; padding: 8px; text-align: left; }}
            th {{ background-color: #245C48; color: white; }}
            tr:nth-child(even) {{ background-color: #f5f5f0; }}
            .meta {{ color: #666; font-size: 14px; margin-bottom: 20px; }}
            .footer {{ margin-top: 50px; text-align: center; color: #999; font-size: 12px; }}
        </style>
    </head>
    <body>
        <h1>{title}</h1>
        <div class="meta">
            <p><strong>Report Type:</strong> {type}</p>
            <p><strong>Generated:</strong> {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC</p>
            <p><strong>Period:</strong> {start_date.strftime('%Y-%m-%d') if start_date else 'All time'} to {end_date.strftime('%Y-%m-%d') if end_date else 'Present'}</p>
            <p><strong>Filters:</strong> {json.dumps(filters) if filters else 'None'}</p>
        </div>
    """

    if type in ["analytics", "incidents"]:
        # Add incident summary
        total_incidents = db.query(func.count(Incident.id))
        if start_date:
            total_incidents = total_incidents.filter(Incident.created_at >= start_date)
        if end_date:
            total_incidents = total_incidents.filter(Incident.created_at <= end_date)
        total_incidents = total_incidents.scalar() or 0

        html_content += f"<h2>Summary</h2><p>Total Incidents: <strong>{total_incidents}</strong></p>"

        # Category breakdown
        cat_results = db.query(Incident.category, func.count(Incident.id))
        if start_date:
            cat_results = cat_results.filter(Incident.created_at >= start_date)
        if end_date:
            cat_results = cat_results.filter(Incident.created_at <= end_date)
        cat_results = cat_results.group_by(Incident.category).all()

        html_content += "<h2>Incidents by Category</h2><table><tr><th>Category</th><th>Count</th></tr>"
        for cat, count in cat_results:
            html_content += f"<tr><td>{cat.value.replace('_', ' ').title()}</td><td>{count}</td></tr>"
        html_content += "</table>"

        # Severity breakdown
        sev_results = db.query(Incident.severity, func.count(Incident.id))
        if start_date:
            sev_results = sev_results.filter(Incident.created_at >= start_date)
        if end_date:
            sev_results = sev_results.filter(Incident.created_at <= end_date)
        sev_results = sev_results.group_by(Incident.severity).all()

        html_content += "<h2>Incidents by Severity</h2><table><tr><th>Severity</th><th>Count</th></tr>"
        for sev, count in sev_results:
            html_content += f"<tr><td>{sev.value.title()}</td><td>{count}</td></tr>"
        html_content += "</table>"

        if include_raw_data and type == "incidents":
            query = db.query(Incident)
            if start_date:
                query = query.filter(Incident.created_at >= start_date)
            if end_date:
                query = query.filter(Incident.created_at <= end_date)
            incidents = query.order_by(Incident.created_at.desc()).limit(100).all()

            html_content += "<h2>Recent Incidents (Latest 100)</h2>"
            html_content += "<table><tr><th>ID</th><th>Category</th><th>Severity</th><th>Location</th><th>Source</th><th>Date</th></tr>"
            for inc in incidents:
                html_content += f"<tr><td>{inc.id}</td><td>{inc.category.value}</td><td>{inc.severity.value}</td><td>{inc.address or f'{inc.latitude}, {inc.longitude}'}</td><td>{inc.source_type.value}</td><td>{inc.created_at.strftime('%Y-%m-%d') if inc.created_at else ''}</td></tr>"
            html_content += "</table>"

    elif type == "detections":
        total_detections = db.query(func.count(Detection.id)).join(Incident)
        if start_date:
            total_detections = total_detections.filter(Incident.created_at >= start_date)
        if end_date:
            total_detections = total_detections.filter(Incident.created_at <= end_date)
        total_detections = total_detections.scalar() or 0

        html_content += f"<h2>Summary</h2><p>Total Detections: <strong>{total_detections}</strong></p>"

        # By model
        model_results = db.query(Detection.model_name, func.count(Detection.id), func.avg(Detection.confidence)).join(Incident)
        if start_date:
            model_results = model_results.filter(Incident.created_at >= start_date)
        if end_date:
            model_results = model_results.filter(Incident.created_at <= end_date)
        model_results = model_results.group_by(Detection.model_name).all()

        html_content += "<h2>Detections by Model</h2><table><tr><th>Model</th><th>Count</th><th>Avg Confidence</th></tr>"
        for model, count, avg_conf in model_results:
            html_content += f"<tr><td>{model}</td><td>{count}</td><td>{avg_conf:.2%}</td></tr>"
        html_content += "</table>"

    elif type == "risk":
        # Risk summary
        predictions = db.query(Prediction)
        if start_date:
            predictions = predictions.filter(Prediction.created_at >= start_date)
        if end_date:
            predictions = predictions.filter(Prediction.created_at <= end_date)
        predictions = predictions.all()

        if predictions:
            zone_stats = {}
            for pred in predictions:
                if pred.zone_id not in zone_stats:
                    zone_stats[pred.zone_id] = {"zone_name": pred.zone_name, "scores": [], "categories": {"high": 0, "moderate": 0, "low": 0}}
                zone_stats[pred.zone_id]["scores"].append(pred.risk_score)
                zone_stats[pred.zone_id]["categories"][pred.risk_category] += 1

            html_content += "<h2>Risk by Zone</h2>"
            html_content += "<table><tr><th>Zone</th><th>Avg Risk</th><th>Max Risk</th><th>Predictions</th><th>High</th><th>Moderate</th><th>Low</th></tr>"
            for zone_id, stats in sorted(zone_stats.items(), key=lambda x: sum(x[1]["scores"])/len(x[1]["scores"]), reverse=True):
                scores = stats["scores"]
                html_content += f"<tr><td>{stats['zone_name']} ({zone_id})</td><td>{sum(scores)/len(scores):.2%}</td><td>{max(scores):.2%}</td><td>{len(scores)}</td><td>{stats['categories']['high']}</td><td>{stats['categories']['moderate']}</td><td>{stats['categories']['low']}</td></tr>"
            html_content += "</table>"
        else:
            html_content += "<p>No risk predictions in the selected period.</p>"

    html_content += f"""
        <div class="footer">
            <p>Generated by NagarLens AI — Urban Infrastructure Monitoring Platform</p>
            <p>This report can be printed to PDF using your browser's print function (Ctrl+P / Cmd+P)</p>
        </div>
    </body>
    </html>
    """

    return StreamingResponse(
        io.BytesIO(html_content.encode("utf-8")),
        media_type="text/html",
        headers={"Content-Disposition": f"attachment; filename=nagarlens_{type}_{datetime.utcnow().strftime('%Y%m%d')}.html"}
    )


@router.get("", response_model=PaginatedResponse)
async def list_reports(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    type: Optional[str] = None,
    status: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db)
) -> PaginatedResponse:
    """
    List generated reports with filtering and pagination.
    """
    query = db.query(Report)

    if type:
        query = query.filter(Report.type == type)
    if status:
        query = query.filter(Report.status == status)
    if start_date:
        try:
            sd = datetime.fromisoformat(start_date)
            query = query.filter(Report.created_at >= sd)
        except ValueError:
            pass
    if end_date:
        try:
            ed = datetime.fromisoformat(end_date)
            query = query.filter(Report.created_at <= ed)
        except ValueError:
            pass
    if search:
        query = query.filter(Report.title.ilike(f"%{search}%"))

    query = query.order_by(desc(Report.created_at))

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


@router.get("/{report_id}")
async def get_report(report_id: int, db: Session = Depends(get_db)):
    """Get a single report by ID."""
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@router.get("/{report_id}/download")
async def download_report(report_id: int, db: Session = Depends(get_db)):
    """Download a previously generated report."""
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    if not report.file_path:
        raise HTTPException(status_code=404, detail="Report file not found")

    # In a real implementation, serve the file
    # For now, regenerate
    return await generate_report(
        title=report.title,
        type=report.type,
        format=report.format,
        filters=report.filters,
        include_charts=report.include_charts,
        include_raw_data=report.include_raw_data,
        db=db
    )


@router.delete("/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_report(report_id: int, db: Session = Depends(get_db)):
    """Delete a report record."""
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    db.delete(report)
    db.commit()