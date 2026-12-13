from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.routes.requests import get_request_or_404
from app.schemas.project import ClarificationQuestionOut
from app.services.question_service import list_questions_for_request

router = APIRouter(prefix="/requests/{request_id}", tags=["Clarification Questions"], dependencies=[Depends(get_current_user)])


@router.get("/questions", response_model=list[ClarificationQuestionOut])
def get_clarification_questions(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> list[ClarificationQuestionOut]:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.status != "analyzed":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Clarification questions unavailable. Run analysis first.",
        )
    questions = list_questions_for_request(db, request_id)
    return [ClarificationQuestionOut.model_validate(q) for q in questions]
