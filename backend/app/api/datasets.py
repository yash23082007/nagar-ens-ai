from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from typing import List, Optional, Dict, Any

from app.database import get_db
from app.models import Dataset, Incident
from app.schemas import DatasetCreate, DatasetRead, PaginatedResponse

router = APIRouter()


@router.post("", response_model=DatasetRead, status_code=status.HTTP_201_CREATED)
async def create_dataset(dataset: DatasetCreate, db: Session = Depends(get_db)) -> DatasetRead:
    """
    Register a new dataset in the catalog.
    """
    db_dataset = Dataset(**dataset.model_dump())
    db.add(db_dataset)
    db.commit()
    db.refresh(db_dataset)
    return db_dataset


@router.get("", response_model=PaginatedResponse)
async def list_datasets(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
) -> PaginatedResponse:
    """
    List datasets with filtering and pagination.
    """
    query = db.query(Dataset)

    if is_active is not None:
        query = query.filter(Dataset.is_active == is_active)

    query = query.order_by(desc(Dataset.last_updated))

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


@router.get("/{dataset_id}", response_model=DatasetRead)
async def get_dataset(dataset_id: int, db: Session = Depends(get_db)) -> DatasetRead:
    """
    Get a single dataset by ID.
    """
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return dataset


@router.patch("/{dataset_id}", response_model=DatasetRead)
async def update_dataset(
    dataset_id: int,
    name: Optional[str] = None,
    source: Optional[str] = None,
    license: Optional[str] = None,
    record_count: Optional[int] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
) -> DatasetRead:
    """
    Update a dataset record.
    """
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    if name is not None:
        dataset.name = name
    if source is not None:
        dataset.source = source
    if license is not None:
        dataset.license = license
    if record_count is not None:
        dataset.record_count = record_count
    if is_active is not None:
        dataset.is_active = is_active

    db.commit()
    db.refresh(dataset)
    return dataset


@router.delete("/{dataset_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_dataset(dataset_id: int, db: Session = Depends(get_db)):
    """
    Delete a dataset record.
    """
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    db.delete(dataset)
    db.commit()


@router.get("/stats/summary")
async def get_dataset_stats(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """
    Get dataset catalog statistics.
    """
    total = db.query(func.count(Dataset.id)).scalar() or 0
    active = db.query(func.count(Dataset.id)).filter(Dataset.is_active == True).scalar() or 0

    total_records = db.query(func.sum(Dataset.record_count)).scalar() or 0

    # Incidents by category (as dataset proxy)
    cat_stats = db.query(
        Incident.category,
        func.count(Incident.id)
    ).group_by(Incident.category).all()

    return {
        "total_datasets": total,
        "active_datasets": active,
        "total_records": total_records,
        "incidents_by_category": {cat.value: count for cat, count in cat_stats},
    }