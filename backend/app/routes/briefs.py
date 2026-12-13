from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.routes.requests import get_request_or_404
from app.schemas.brief import (
    BriefStatusUpdate,
    BriefVersionOut,
    ProjectBriefOut,
    ProjectBriefUpdate,
)
from app.services.ai_service import AIService, get_ai_service
from app.services.analysis_service import run_project_analysis
from app.services.brief_service import (
    generate_or_refresh_brief,
    transition_brief_status,
    update_existing_brief,
)
from app.services.export_service import (
    render_brief_markdown,
    render_brief_pdf,
    safe_filename_slug,
)
from app.services.risk_service import analyze_scope_risks

router = APIRouter(prefix="/requests/{request_id}", tags=["Project Briefs"], dependencies=[Depends(get_current_user)])


@router.post("/generate-brief", response_model=ProjectBriefOut, status_code=status.HTTP_201_CREATED)
def generate_brief(
    request_id: str,
    db: Session = Depends(get_db),
    ai_service: AIService = Depends(get_ai_service),
    current_user: dict = Depends(get_current_user),
) -> ProjectBriefOut:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.status != "analyzed":
        run_project_analysis(db=db, project_req=project_req, ai_service=ai_service, force_refresh=False)
        db.refresh(project_req)
    brief = generate_or_refresh_brief(
        db=db,
        project_req=project_req,
        created_by=current_user["username"],
    )
    return ProjectBriefOut.model_validate(brief)


@router.get("/brief", response_model=ProjectBriefOut)
def get_brief(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> ProjectBriefOut:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.project_brief is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project brief has not been generated yet.",
        )
    return ProjectBriefOut.model_validate(project_req.project_brief)


@router.put("/brief", response_model=ProjectBriefOut)
def update_brief(
    request_id: str,
    payload: ProjectBriefUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> ProjectBriefOut:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.project_brief is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project brief has not been generated yet.",
        )
    updated = update_existing_brief(
        db=db,
        brief=project_req.project_brief,
        payload=payload,
        updated_by=current_user["username"],
    )
    return ProjectBriefOut.model_validate(updated)


@router.patch("/brief/status", response_model=ProjectBriefOut)
def update_brief_status(
    request_id: str,
    payload: BriefStatusUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> ProjectBriefOut:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.project_brief is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project brief has not been generated yet.",
        )
    updated = transition_brief_status(
        db=db,
        brief=project_req.project_brief,
        new_status=payload.approval_status,
        actor=current_user["username"],
        change_note=payload.change_note,
    )
    return ProjectBriefOut.model_validate(updated)


@router.get("/brief/versions", response_model=list[BriefVersionOut])
def list_brief_versions(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> list[BriefVersionOut]:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.project_brief is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project brief has not been generated yet.",
        )
    return [BriefVersionOut.model_validate(v) for v in project_req.project_brief.versions]


@router.get("/brief/export")
def export_brief(
    request_id: str,
    format: Literal["markdown", "pdf"] = Query("markdown"),
    include_risks: bool = Query(True),
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> Response:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.project_brief is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project brief has not been generated yet.",
        )

    brief = project_req.project_brief
    risk_report = analyze_scope_risks(project_req) if include_risks else None
    slug = safe_filename_slug(brief.project_title)

    if format == "pdf":
        pdf_bytes = render_brief_pdf(brief, risk_report=risk_report)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{slug}-v{brief.version}.pdf"'},
        )

    md_text = render_brief_markdown(brief, risk_report=risk_report)
    return Response(
        content=md_text,
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{slug}-v{brief.version}.md"'},
    )
