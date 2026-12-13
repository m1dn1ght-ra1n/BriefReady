from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.routes.requests import get_request_or_404
from app.schemas.project import (
    AnalysisTriggerRequest,
    ConflictRecordOut,
    FullAnalysisResponse,
    ReadinessScoreOut,
    ScopeAnalysisRequest,
    ScopeAnalysisResponse,
    ScopeRiskReport,
)
from app.services.ai_service import AIService, get_ai_service
from app.services.analysis_service import build_analysis_response, run_project_analysis
from app.services.conflict_service import list_conflicts_for_request
from app.services.risk_service import analyze_scope_risks
from app.services.scope_service import evaluate_scope_creep

router = APIRouter(prefix="/requests/{request_id}", tags=["AI Analysis & Diagnostics"], dependencies=[Depends(get_current_user)])


@router.post("/analyze", response_model=FullAnalysisResponse)
def analyze_request(
    request_id: str,
    payload: AnalysisTriggerRequest | None = None,
    db: Session = Depends(get_db),
    ai_service: AIService = Depends(get_ai_service),
    current_user: dict = Depends(get_current_user),
) -> FullAnalysisResponse:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    force = payload.force_refresh if payload else False
    return run_project_analysis(db=db, project_req=project_req, ai_service=ai_service, force_refresh=force)


@router.get("/analysis", response_model=FullAnalysisResponse)
def get_analysis(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> FullAnalysisResponse:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.status != "analyzed" or project_req.readiness_score is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Analysis has not been run for this project request yet.",
        )
    return build_analysis_response(project_req, cached=True)


@router.get("/readiness", response_model=ReadinessScoreOut)
def get_readiness_score(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> ReadinessScoreOut:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.readiness_score is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Readiness score unavailable. Run analysis first.",
        )
    return ReadinessScoreOut.model_validate(project_req.readiness_score)


@router.get("/conflicts", response_model=list[ConflictRecordOut])
def get_conflicts(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> list[ConflictRecordOut]:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    if project_req.status != "analyzed":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conflict analysis unavailable. Run analysis first.",
        )
    conflicts = list_conflicts_for_request(db, request_id)
    return [ConflictRecordOut.model_validate(c) for c in conflicts]


@router.post("/scope-analysis", response_model=ScopeAnalysisResponse)
def analyze_scope(
    request_id: str,
    payload: ScopeAnalysisRequest,
    db: Session = Depends(get_db),
    ai_service: AIService = Depends(get_ai_service),
    current_user: dict = Depends(get_current_user),
) -> ScopeAnalysisResponse:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    return evaluate_scope_creep(db=db, project_req=project_req, payload=payload, ai_service=ai_service)


@router.get("/scope-risks", response_model=ScopeRiskReport)
def get_scope_risks(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> ScopeRiskReport:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    return analyze_scope_risks(project_req)
