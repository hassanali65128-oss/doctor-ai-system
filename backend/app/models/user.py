"""User SQLAlchemy model for doctors and administrators."""

import enum

from sqlalchemy import Boolean, DateTime, Enum, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class UserRole(str, enum.Enum):
    """Allowed system user roles."""

    DOCTOR = "doctor"
    ADMIN = "admin"


class User(Base):
    """Represents a system user (doctor or admin)."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role", values_callable=lambda obj: [e.value for e in obj]),
        nullable=False,
        default=UserRole.DOCTOR,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships (no cascading delete to preserve medical and audit records)
    consultations = relationship("Consultation", back_populates="doctor", passive_deletes=True)
    clinical_notes = relationship("ClinicalNote", back_populates="doctor", passive_deletes=True)
    prescriptions = relationship("Prescription", back_populates="doctor", passive_deletes=True)
    audit_logs = relationship("AuditLog", back_populates="user", passive_deletes=True)
