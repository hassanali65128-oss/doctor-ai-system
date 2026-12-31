"""Health check API routes."""

import os

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health")
def health_check():
    """Return service health status and project name."""
    project_name = os.getenv(
        "APP_NAME",
        "AI-Powered Doctor's Note Taker & Prescription System",
    )
    return {
        "status": "healthy",
        "project": project_name,
    }


@router.get("/health/db")
def database_health_check(db: Session = Depends(get_db)):
    """Verify PostgreSQL connectivity without exposing credentials or internal errors."""
    try:
        db.execute(text("SELECT 1"))
        return {
            "status": "healthy",
            "database": "connected",
        }
    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection unavailable",
        )
