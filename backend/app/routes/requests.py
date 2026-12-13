from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.entities import ProjectRequest, ProjectScopeBaseline
from app.schemas.auth import MessageResponse
from app.schemas.project import ProjectRequestCreate, ProjectRequestDetail, ProjectRequestSummary

router = APIRouter(prefix="/requests", tags=["Project Requests"], dependencies=[Depends(get_current_user)])


def get_request_or_404(
    db: Session,
    request_id: str,
    user_id: str | None = None,
) -> ProjectRequest:
    obj = db.get(ProjectRequest, request_id)
    if obj is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project request not found.")
    if user_id is not None and obj.user_id is not None and obj.user_id != user_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project request not found.")
    return obj


@router.post("", response_model=ProjectRequestDetail, status_code=status.HTTP_201_CREATED)
def create_project_request(
    payload: ProjectRequestCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> ProjectRequestDetail:
    auto_title = (payload.title or "").strip() or f"Untitled Request - {payload.raw_request_text[:45].strip()}..."
    entity = ProjectRequest(
        user_id=current_user["user_id"],
        title=auto_title,
        client_label=payload.client_label,
        raw_request_text=payload.raw_request_text,
    )
    db.add(entity)
    db.flush()

    if payload.baseline_text and payload.baseline_text.strip():
        baseline = ProjectScopeBaseline(
            request_id=entity.id,
            baseline_text=payload.baseline_text.strip(),
            approved_items=[],
        )
        db.add(baseline)

    db.commit()
    db.refresh(entity)
    return ProjectRequestDetail(
        id=entity.id,
        title=entity.title,
        client_label=entity.client_label,
        status=entity.status,
        ai_provider_used=entity.ai_provider_used,
        created_at=entity.created_at,
        updated_at=entity.updated_at,
        raw_request_text=entity.raw_request_text,
        analysis_summary=entity.analysis_summary,
        has_baseline=entity.scope_baseline is not None,
    )


@router.get("", response_model=list[ProjectRequestSummary])
def list_project_requests(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> list[ProjectRequestSummary]:
    stmt = (
        select(ProjectRequest)
        .where(ProjectRequest.user_id == current_user["user_id"])
        .order_by(ProjectRequest.created_at.desc())
    )
    items = db.scalars(stmt).all()
    return [ProjectRequestSummary.model_validate(item) for item in items]


@router.get("/{request_id}", response_model=ProjectRequestDetail)
def get_project_request(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> ProjectRequestDetail:
    entity = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    return ProjectRequestDetail(
        id=entity.id,
        title=entity.title,
        client_label=entity.client_label,
        status=entity.status,
        ai_provider_used=entity.ai_provider_used,
        created_at=entity.created_at,
        updated_at=entity.updated_at,
        raw_request_text=entity.raw_request_text,
        analysis_summary=entity.analysis_summary,
        has_baseline=entity.scope_baseline is not None,
    )


@router.delete("/{request_id}", response_model=MessageResponse)
def delete_project_request(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> MessageResponse:
    entity = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    db.delete(entity)
    db.commit()
    return MessageResponse(message="Project request deleted successfully.")
