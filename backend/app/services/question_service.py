from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.entities import ClarificationQuestion


def list_questions_for_request(db: Session, request_id: str) -> list[ClarificationQuestion]:
    stmt = (
        select(ClarificationQuestion)
        .where(ClarificationQuestion.request_id == request_id)
        .order_by(ClarificationQuestion.priority.asc(), ClarificationQuestion.id.asc())
    )
    return list(db.scalars(stmt).all())
