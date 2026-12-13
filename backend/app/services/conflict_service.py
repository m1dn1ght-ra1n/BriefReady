from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.entities import ConflictRecord


def list_conflicts_for_request(db: Session, request_id: str) -> list[ConflictRecord]:
    stmt = select(ConflictRecord).where(ConflictRecord.request_id == request_id)
    return list(db.scalars(stmt).all())
