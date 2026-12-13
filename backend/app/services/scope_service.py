from sqlalchemy.orm import Session
from app.models.entities import ProjectRequest, ProjectScopeBaseline
from app.schemas.project import ScopeAnalysisRequest, ScopeAnalysisResponse, ScopeChangeItem
from app.services.ai_service import AIService, AIServiceError, map_ai_error_to_http


def evaluate_scope_creep(
    db: Session,
    project_req: ProjectRequest,
    payload: ScopeAnalysisRequest,
    ai_service: AIService,
) -> ScopeAnalysisResponse:
    baseline = project_req.scope_baseline
    effective_baseline_text = (payload.baseline_text or "").strip() or (
        baseline.baseline_text.strip() if baseline else ""
    )

    if not effective_baseline_text:
        return ScopeAnalysisResponse(
            request_id=project_req.id,
            status="Baseline unavailable",
            message="Baseline unavailable: No approved project scope baseline exists for comparison.",
        )

    if payload.baseline_text and not baseline:
        baseline = ProjectScopeBaseline(
            request_id=project_req.id,
            baseline_text=effective_baseline_text,
            approved_items=[],
        )
        db.add(baseline)
        db.flush()

    try:
        ai_result = ai_service.analyze_scope_creep(
            baseline_text=effective_baseline_text,
            new_request_text=payload.new_request_text,
        )
    except AIServiceError as exc:
        raise map_ai_error_to_http(exc) from exc

    new_items = [
        ScopeChangeItem(
            item=x.item,
            change_type="New Requirement",
            evidence=x.evidence,
            explanation=x.explanation,
        )
        for x in ai_result.newly_introduced_requirements
    ]
    mod_items = [
        ScopeChangeItem(
            item=x.item,
            change_type="Modified Requirement",
            evidence=x.evidence,
            explanation=x.explanation,
        )
        for x in ai_result.modified_requirements
    ]
    clar_items = [
        ScopeChangeItem(
            item=x.item,
            change_type="Clarification Only",
            evidence=x.evidence,
            explanation=x.explanation,
        )
        for x in ai_result.clarifications_only
    ]

    response = ScopeAnalysisResponse(
        request_id=project_req.id,
        status="Analyzed",
        message=(
            f"Detected {len(new_items)} new requirement(s), {len(mod_items)} modified requirement(s), "
            f"and {len(clar_items)} clarification(s) against the baseline."
        ),
        baseline_excerpt=effective_baseline_text[:300],
        newly_introduced_requirements=new_items,
        modified_requirements=mod_items,
        clarifications_only=clar_items,
    )

    if baseline:
        baseline.last_comparison_result = response.model_dump()
        db.commit()

    return response
