from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.models.entities import (
    ClarificationQuestion,
    ConflictRecord,
    ExtractedRequirement,
    ProjectRequest,
    ReadinessScore,
    RequirementClassification,
)
from app.schemas.project import (
    ClarificationQuestionOut,
    ConflictRecordOut,
    FullAnalysisResponse,
    ReadinessScoreOut,
    RequirementItemOut,
)
from app.services.ai_service import AIService, AIServiceError, map_ai_error_to_http
from app.services.readiness_service import compute_readiness_score

REQUIRED_CATEGORIES = [
    "Objective",
    "Feature",
    "Deliverable",
    "Timeline",
    "Technical",
    "Constraint",
    "Responsibility",
    "CompletionCriteria",
]


def run_project_analysis(
    db: Session,
    project_req: ProjectRequest,
    ai_service: AIService,
    force_refresh: bool = False,
) -> FullAnalysisResponse:
    if (
        not force_refresh
        and project_req.status == "analyzed"
        and project_req.readiness_score is not None
        and len(project_req.requirements) > 0
    ):
        return build_analysis_response(project_req, cached=True)

    try:
        envelope = ai_service.analyze_project_request(project_req.raw_request_text)
    except AIServiceError as exc:
        raise map_ai_error_to_http(exc) from exc

    db.execute(delete(ExtractedRequirement).where(ExtractedRequirement.request_id == project_req.id))
    db.execute(delete(ClarificationQuestion).where(ClarificationQuestion.request_id == project_req.id))
    db.execute(delete(ConflictRecord).where(ConflictRecord.request_id == project_req.id))
    db.execute(delete(ReadinessScore).where(ReadinessScore.request_id == project_req.id))
    db.flush()

    present_categories = {item.category for item in envelope.requirements}
    persisted_reqs: list[ExtractedRequirement] = []

    for item in envelope.requirements:
        req_entity = ExtractedRequirement(
            request_id=project_req.id,
            category=item.category,
            statement=item.statement,
        )
        db.add(req_entity)
        db.flush()

        cls_entity = RequirementClassification(
            requirement_id=req_entity.id,
            status=item.status,
            source_quote=item.source_quote,
            reason=item.reason,
            vague_terms=item.vague_terms,
        )
        db.add(cls_entity)
        req_entity.classification = cls_entity
        persisted_reqs.append(req_entity)

    for missing_cat in REQUIRED_CATEGORIES:
        if missing_cat not in present_categories:
            req_entity = ExtractedRequirement(
                request_id=project_req.id,
                category=missing_cat,
                statement=f"{missing_cat} not specified in original client request.",
            )
            db.add(req_entity)
            db.flush()
            cls_entity = RequirementClassification(
                requirement_id=req_entity.id,
                status="Missing",
                source_quote=None,
                reason=f"No information regarding {missing_cat} was provided by the client.",
                vague_terms=[],
            )
            db.add(cls_entity)
            req_entity.classification = cls_entity
            persisted_reqs.append(req_entity)

    seen_questions: set[str] = set()
    persisted_questions: list[ClarificationQuestion] = []
    for q in sorted(envelope.clarification_questions, key=lambda x: x.priority):
        norm_q = q.question.strip().lower()
        if norm_q in seen_questions:
            continue
        seen_questions.add(norm_q)
        q_entity = ClarificationQuestion(
            request_id=project_req.id,
            priority=q.priority,
            category=q.category,
            question=q.question.strip(),
            rationale=q.rationale.strip(),
            related_quote=q.related_quote,
        )
        db.add(q_entity)
        persisted_questions.append(q_entity)

    persisted_conflicts: list[ConflictRecord] = []
    for c in envelope.conflicts:
        c_entity = ConflictRecord(
            request_id=project_req.id,
            statement_a=c.statement_a,
            statement_b=c.statement_b,
            explanation=c.explanation,
            source_evidence=c.source_evidence,
            suggested_question=c.suggested_question,
        )
        db.add(c_entity)
        persisted_conflicts.append(c_entity)

    if not persisted_questions:
        fallback_items: list[tuple[str, str, str, str | None]] = []
        for c in persisted_conflicts:
            if c.suggested_question:
                fallback_items.append(("Conflict", c.suggested_question, c.explanation, c.source_evidence))
        for req_entity in persisted_reqs:
            if req_entity.classification and req_entity.classification.status == "Unclear":
                fallback_items.append((
                    req_entity.category,
                    f"Could you clarify: {req_entity.statement}?",
                    req_entity.classification.reason,
                    req_entity.classification.source_quote,
                ))
        for req_entity in persisted_reqs:
            if req_entity.classification and req_entity.classification.status == "Missing":
                fallback_items.append((
                    req_entity.category,
                    f"What are the specific {req_entity.category.lower()} requirements for this project?",
                    req_entity.classification.reason,
                    None,
                ))
        for priority_idx, (cat, q_text, rationale, quote) in enumerate(fallback_items[:6], start=1):
            norm_q = q_text.strip().lower()
            if norm_q in seen_questions:
                continue
            seen_questions.add(norm_q)
            q_entity = ClarificationQuestion(
                request_id=project_req.id,
                priority=priority_idx,
                category=cat,
                question=q_text,
                rationale=rationale,
                related_quote=quote,
            )
            db.add(q_entity)
            persisted_questions.append(q_entity)

    readiness_entity = compute_readiness_score(
        request_id=project_req.id,
        requirements=persisted_reqs,
        conflict_count=len(persisted_conflicts),
        unresolved_question_count=len(persisted_questions),
    )
    db.add(readiness_entity)

    if project_req.title.startswith("Untitled Request") and envelope.suggested_title:
        project_req.title = envelope.suggested_title[:200]

    project_req.status = "analyzed"
    project_req.ai_provider_used = ai_service.active_provider_label
    project_req.analysis_summary = envelope.analysis_summary
    project_req.raw_ai_payload = envelope.model_dump()

    db.commit()
    db.refresh(project_req)
    return build_analysis_response(project_req, cached=False)


def build_analysis_response(project_req: ProjectRequest, cached: bool) -> FullAnalysisResponse:
    req_items = [
        RequirementItemOut(
            id=r.id,
            category=r.category,
            statement=r.statement,
            status=r.classification.status if r.classification else "Missing",
            source_quote=r.classification.source_quote if r.classification else None,
            reason=r.classification.reason if r.classification else "Not classified",
            vague_terms=r.classification.vague_terms if r.classification else [],
        )
        for r in project_req.requirements
    ]
    questions = [ClarificationQuestionOut.model_validate(q) for q in project_req.questions]
    conflicts = [ConflictRecordOut.model_validate(c) for c in project_req.conflicts]
    readiness = ReadinessScoreOut.model_validate(project_req.readiness_score)

    return FullAnalysisResponse(
        request_id=project_req.id,
        status=project_req.status,
        cached=cached,
        ai_provider_used=project_req.ai_provider_used,
        analysis_summary=project_req.analysis_summary,
        requirements=req_items,
        questions=questions,
        readiness=readiness,
        conflicts=conflicts,
    )
