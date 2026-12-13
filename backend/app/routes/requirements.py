from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.routes.requests import get_request_or_404
from app.schemas.project import ClassificationStatus, RequirementItemOut

router = APIRouter(prefix="/requests/{request_id}", tags=["Requirements"], dependencies=[Depends(get_current_user)])


@router.get("/requirements", response_model=list[RequirementItemOut])
def get_requirements(
    request_id: str,
    status_filter: Optional[ClassificationStatus] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> list[RequirementItemOut]:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.status != "analyzed":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Requirements unavailable. Run analysis first.",
        )

    results: list[RequirementItemOut] = []
    for req in project_req.requirements:
        cls = req.classification
        req_status = cls.status if cls else "Missing"
        if status_filter and req_status != status_filter:
            continue
        results.append(
            RequirementItemOut(
                id=req.id,
                category=req.category,
                statement=req.statement,
                status=req_status,
                source_quote=cls.source_quote if cls else None,
                reason=cls.reason if cls else "Not classified",
                vague_terms=cls.vague_terms if cls else [],
            )
        )
    return results
