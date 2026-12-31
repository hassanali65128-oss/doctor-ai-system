"""Audit logging service.

Records security and workflow events without storing passwords, tokens,
or unnecessary sensitive medical details.
"""

from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog


def log_activity(
    db: Session,
    *,
    user_id: int | None,
    action: str,
    entity_type: str,
    entity_id: int,
    details: str | None = None,
) -> AuditLog:
    """Persist an audit log entry inside the current database transaction."""
    entry = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry
