from sqlalchemy import Column, Integer, String, Float, DateTime, Text, ForeignKey, Enum as SQLEnum, Index, Boolean, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum
from datetime import datetime


class IncidentCategory(str, enum.Enum):
    POTHOLE = "pothole"
    ROAD_CRACK = "road_crack"
    ROAD_SURFACE_DAMAGE = "road_surface_damage"
    GARBAGE_ACCUMULATION = "garbage_accumulation"
    OVERFLOWING_WASTE_BIN = "overflowing_waste_bin"
    WATERLOGGING = "waterlogging"
    STREETLIGHT_ISSUE = "streetlight_issue"
    DRAINAGE_ISSUE = "drainage_issue"
    OTHER = "other"


class SeverityLevel(str, enum.Enum):
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"
    CRITICAL = "critical"


class SourceType(str, enum.Enum):
    MODEL_DETECTED = "model_detected"
    USER_REPORTED = "user_reported"
    IMPORTED = "imported"


class VerificationStatus(str, enum.Enum):
    UNVERIFIED = "unverified"
    VERIFIED = "verified"
    REJECTED = "rejected"


class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(SQLEnum(IncidentCategory), nullable=False, index=True)
    description = Column(Text, nullable=True)
    severity = Column(SQLEnum(SeverityLevel), nullable=False, index=True)
    confidence = Column(Float, nullable=True)
    latitude = Column(Float, nullable=True, index=True)
    longitude = Column(Float, nullable=True, index=True)
    address = Column(String(500), nullable=True)
    image_path = Column(String(500), nullable=True)
    annotated_image_path = Column(String(500), nullable=True)
    source_type = Column(SQLEnum(SourceType), nullable=False, default=SourceType.USER_REPORTED)
    verification_status = Column(SQLEnum(VerificationStatus), nullable=False, default=VerificationStatus.UNVERIFIED)
    is_demo = Column(Boolean, default=False, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    detections = relationship("Detection", back_populates="incident", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_incidents_lat_lon", "latitude", "longitude"),
        Index("ix_incidents_category_severity", "category", "severity"),
        Index("ix_incidents_created_at_category", "created_at", "category"),
    )


class Detection(Base):
    __tablename__ = "detections"

    id = Column(Integer, primary_key=True, index=True)
    incident_id = Column(Integer, ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True)
    model_name = Column(String(100), nullable=False)
    model_version = Column(String(50), nullable=True)
    predicted_class = Column(String(100), nullable=False)
    confidence = Column(Float, nullable=False)
    bounding_boxes = Column(JSON, nullable=True)  # [{"x":..., "y":..., "w":..., "h":..., "class":...}]
    inference_time_ms = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    incident = relationship("Incident", back_populates="detections")


class Prediction(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True)
    area_identifier = Column(String(100), nullable=False, index=True)  # grid cell or ward
    risk_score = Column(Float, nullable=False)
    risk_category = Column(String(20), nullable=False)  # low, moderate, high
    model_version = Column(String(50), nullable=True)
    prediction_horizon = Column(String(50), nullable=True)  # e.g., "30_days"
    contributing_factors = Column(JSON, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    __table_args__ = (
        Index("ix_predictions_area_created", "area_identifier", "created_at"),
    )


class Dataset(Base):
    __tablename__ = "datasets"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    source = Column(String(500), nullable=True)
    license = Column(String(200), nullable=True)
    record_count = Column(Integer, default=0)
    last_updated = Column(DateTime(timezone=True), server_default=func.now())
    is_active = Column(Boolean, default=True)


class Model(Base):
    __tablename__ = "models"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    version = Column(String(50), nullable=False)
    task = Column(String(100), nullable=False)  # detection, classification, prediction, etc.
    framework = Column(String(50), nullable=False)  # pytorch, sklearn, xgboost, opencv
    model_path = Column(String(500), nullable=True)
    supported_classes = Column(JSON, nullable=True)  # list of class names
    input_requirements = Column(JSON, nullable=True)  # e.g., {"image_size": 640, "format": "RGB"}
    output_format = Column(JSON, nullable=True)  # description of output structure
    metrics = Column(JSON, nullable=True)  # evaluation metrics
    license = Column(String(200), nullable=True)
    source_url = Column(String(500), nullable=True)
    status = Column(String(20), default="operational")  # operational, training, deprecated
    limitations = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    __table_args__ = (
        Index("ix_models_task_status", "task", "status"),
    )


class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(300), nullable=False)
    type = Column(String(50), nullable=False, index=True)  # analytics, incidents, detections, predictions, risk, custom
    format = Column(String(20), nullable=False)  # pdf, csv, geojson
    status = Column(String(20), default="pending", index=True)  # pending, generating, completed, failed
    filters = Column(JSON, nullable=True)
    include_charts = Column(Boolean, default=True)
    include_raw_data = Column(Boolean, default=False)
    file_path = Column(String(500), nullable=True)
    file_size = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        Index("ix_reports_type_status", "type", "status"),
        Index("ix_reports_created_at", "created_at"),
    )