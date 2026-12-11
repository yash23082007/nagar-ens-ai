from pydantic import BaseModel, Field, field_validator
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum
from app.models import IncidentCategory, SeverityLevel, SourceType, VerificationStatus


class IncidentCategoryEnum(str, Enum):
    POTHOLE = "pothole"
    ROAD_CRACK = "road_crack"
    ROAD_SURFACE_DAMAGE = "road_surface_damage"
    GARBAGE_ACCUMULATION = "garbage_accumulation"
    OVERFLOWING_WASTE_BIN = "overflowing_waste_bin"
    WATERLOGGING = "waterlogging"
    STREETLIGHT_ISSUE = "streetlight_issue"
    DRAINAGE_ISSUE = "drainage_issue"
    OTHER = "other"


class SeverityLevelEnum(str, Enum):
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"
    CRITICAL = "critical"


class SourceTypeEnum(str, Enum):
    MODEL_DETECTED = "model_detected"
    USER_REPORTED = "user_reported"
    IMPORTED = "imported"


class VerificationStatusEnum(str, Enum):
    UNVERIFIED = "unverified"
    VERIFIED = "verified"
    REJECTED = "rejected"


# Base schemas
class IncidentBase(BaseModel):
    category: IncidentCategoryEnum
    description: Optional[str] = None
    severity: SeverityLevelEnum
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0)
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    address: Optional[str] = None
    image_path: Optional[str] = None
    source_type: SourceTypeEnum = SourceTypeEnum.USER_REPORTED
    is_demo: bool = False


class IncidentCreate(IncidentBase):
    pass


class IncidentUpdate(BaseModel):
    category: Optional[IncidentCategoryEnum] = None
    description: Optional[str] = None
    severity: Optional[SeverityLevelEnum] = None
    confidence: Optional[float] = Field(None, ge=0.0, le=1.0)
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    address: Optional[str] = None
    image_path: Optional[str] = None
    annotated_image_path: Optional[str] = None
    source_type: Optional[SourceTypeEnum] = None
    verification_status: Optional[VerificationStatusEnum] = None
    is_demo: Optional[bool] = None


class IncidentRead(IncidentBase):
    id: int
    annotated_image_path: Optional[str] = None
    verification_status: VerificationStatusEnum = VerificationStatusEnum.UNVERIFIED
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class IncidentWithDetections(IncidentRead):
    detections: List["DetectionRead"] = []


class DetectionBase(BaseModel):
    model_name: str
    model_version: Optional[str] = None
    predicted_class: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    bounding_boxes: Optional[List[Dict[str, Any]]] = None
    inference_time_ms: Optional[float] = None


class DetectionCreate(DetectionBase):
    incident_id: int


class DetectionRead(DetectionBase):
    id: int
    incident_id: int
    created_at: datetime

    class Config:
        from_attributes = True


class PredictionBase(BaseModel):
    area_identifier: str
    risk_score: float = Field(..., ge=0.0, le=1.0)
    risk_category: str
    model_version: Optional[str] = None
    prediction_horizon: Optional[str] = None
    contributing_factors: Optional[Dict[str, Any]] = None
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)


class PredictionCreate(PredictionBase):
    pass


class PredictionRead(PredictionBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class DatasetBase(BaseModel):
    name: str
    source: Optional[str] = None
    license: Optional[str] = None
    record_count: int = 0


class DatasetCreate(DatasetBase):
    pass


class DatasetRead(DatasetBase):
    id: int
    last_updated: datetime
    is_active: bool

    class Config:
        from_attributes = True


class ModelBase(BaseModel):
    name: str
    version: str
    task: str
    framework: str
    model_path: Optional[str] = None
    supported_classes: Optional[List[str]] = None
    input_requirements: Optional[Dict[str, Any]] = None
    output_format: Optional[Dict[str, Any]] = None
    metrics: Optional[Dict[str, Any]] = None
    license: Optional[str] = None
    source_url: Optional[str] = None
    limitations: Optional[str] = None


class ModelCreate(ModelBase):
    pass


class ModelUpdate(BaseModel):
    name: Optional[str] = None
    version: Optional[str] = None
    task: Optional[str] = None
    framework: Optional[str] = None
    model_path: Optional[str] = None
    supported_classes: Optional[List[str]] = None
    input_requirements: Optional[Dict[str, Any]] = None
    output_format: Optional[Dict[str, Any]] = None
    metrics: Optional[Dict[str, Any]] = None
    license: Optional[str] = None
    source_url: Optional[str] = None
    status: Optional[str] = None
    limitations: Optional[str] = None


class ModelRead(ModelBase):
    id: int
    status: str
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# API response wrappers
class PaginatedResponse(BaseModel):
    items: List[Any]
    total: int
    page: int
    page_size: int
    total_pages: int


class StatisticsResponse(BaseModel):
    total_incidents: int
    incidents_by_category: Dict[str, int]
    incidents_by_severity: Dict[str, int]
    incidents_by_source: Dict[str, int]
    verified_count: int
    unverified_count: int
    demo_count: int
    recent_incidents_24h: int


class MapBounds(BaseModel):
    min_lat: float
    max_lat: float
    min_lon: float
    max_lon: float


class GeoJSONFeature(BaseModel):
    type: str = "Feature"
    geometry: Dict[str, Any]
    properties: Dict[str, Any]


class GeoJSONFeatureCollection(BaseModel):
    type: str = "FeatureCollection"
    features: List[GeoJSONFeature]


# Image upload
class ImageUploadResponse(BaseModel):
    incident_id: int
    image_path: str
    detection_id: Optional[int] = None
    detections: List[DetectionRead] = []


# Health check
class HealthResponse(BaseModel):
    status: str
    version: str
    models_loaded: Dict[str, bool]
    database_connected: bool