from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.entities import BriefVersion, ProjectBrief, ProjectRequest
from app.schemas.brief import ProjectBriefUpdate

TBC = "To be confirmed"


def _build_brief_snapshot(brief: ProjectBrief) -> dict:
    return {
        "project_title": brief.project_title,
        "project_overview": brief.project_overview,
        "project_objectives": list(brief.project_objectives or []),
        "confirmed_requirements": list(brief.confirmed_requirements or []),
        "key_features": list(brief.key_features or []),
        "deliverables": list(brief.deliverables or []),
        "deliverables_checklist": list(brief.deliverables_checklist or []),
        "technical_requirements": list(brief.technical_requirements or []),
        "timeline_and_deadlines": brief.timeline_and_deadlines,
        "project_constraints": list(brief.project_constraints or []),
        "roles_and_responsibilities": list(brief.roles_and_responsibilities or []),
        "pending_clarifications": list(brief.pending_clarifications or []),
        "completion_criteria": list(brief.completion_criteria or []),
        "ai_suggestions_separate": list(brief.ai_suggestions_separate or []),
        "approval_status": brief.approval_status,
        "version": brief.version,
    }


def record_brief_version(
    db: Session,
    brief: ProjectBrief,
    change_note: str,
    created_by: str,
) -> BriefVersion:
    version_entry = BriefVersion(
        brief_id=brief.id,
        version_number=brief.version,
        approval_status=brief.approval_status,
        snapshot=_build_brief_snapshot(brief),
        change_note=change_note[:255],
        created_by=created_by[:120],
    )
    db.add(version_entry)
    return version_entry


def generate_or_refresh_brief(
    db: Session,
    project_req: ProjectRequest,
    created_by: str = "workspace_owner",
) -> ProjectBrief:
    confirmed_by_cat: dict[str, list[tuple[str, str]]] = {}
    confirmed_records: list[dict] = []

    for req in project_req.requirements:
        cls = req.classification
        if cls and cls.status == "Confirmed" and cls.source_quote:
            confirmed_by_cat.setdefault(req.category, []).append((req.statement, cls.source_quote))
            confirmed_records.append(
                {
                    "category": req.category,
                    "statement": req.statement,
                    "source_quote": cls.source_quote,
                }
            )

    def statements_for(category: str) -> list[str]:
        items = [stmt for stmt, _ in confirmed_by_cat.get(category, [])]
        return items if items else [TBC]

    raw_ai = project_req.raw_ai_payload or {}
    overview_text = raw_ai.get("overview_confirmed_only") or (
        project_req.analysis_summary if confirmed_records else TBC
    )
    ai_suggestions = list(raw_ai.get("optional_ai_suggestions") or [])

    timeline_items = [stmt for stmt, _ in confirmed_by_cat.get("Timeline", [])]
    timeline_str = "; ".join(timeline_items) if timeline_items else TBC

    deliverables_list = statements_for("Deliverable")
    checklist: list[dict] = []
    for req in project_req.requirements:
        if req.category in ("Deliverable", "Feature") and req.classification:
            if req.classification.status == "Confirmed" and req.classification.source_quote:
                checklist.append(
                    {
                        "item": req.statement,
                        "status": "Confirmed",
                        "source_evidence": req.classification.source_quote,
                        "completed": False,
                    }
                )
            elif req.classification.status == "Unclear":
                checklist.append(
                    {
                        "item": f"{req.statement} ({TBC})",
                        "status": "To be confirmed",
                        "source_evidence": req.classification.source_quote,
                        "completed": False,
                    }
                )

    if not checklist:
        checklist.append(
            {
                "item": f"Project deliverables ({TBC})",
                "status": "To be confirmed",
                "source_evidence": None,
                "completed": False,
            }
        )

    pending_questions = [q.question for q in project_req.questions if not q.is_resolved]
    if not pending_questions:
        pending_questions = ["None — all critical items confirmed."]

    brief = project_req.project_brief
    is_new = brief is None
    if is_new:
        brief = ProjectBrief(request_id=project_req.id, version=1, approval_status="Draft")
        db.add(brief)
    else:
        brief.version = (brief.version or 1) + 1
        brief.approval_status = "Draft"
        brief.approved_by = None
        brief.approved_at = None

    brief.project_title = project_req.title
    brief.project_overview = overview_text
    brief.project_objectives = statements_for("Objective")
    brief.confirmed_requirements = confirmed_records
    brief.key_features = statements_for("Feature")
    brief.deliverables = deliverables_list
    brief.deliverables_checklist = checklist
    brief.technical_requirements = statements_for("Technical")
    brief.timeline_and_deadlines = timeline_str
    brief.project_constraints = statements_for("Constraint")
    brief.roles_and_responsibilities = statements_for("Responsibility")
    brief.pending_clarifications = pending_questions
    brief.completion_criteria = statements_for("CompletionCriteria")
    brief.ai_suggestions_separate = ai_suggestions
    brief.is_user_edited = False

    db.flush()
    record_brief_version(
        db=db,
        brief=brief,
        change_note="Initial brief generated from verified analysis" if is_new else "Regenerated brief from updated analysis",
        created_by=created_by,
    )
    db.commit()
    db.refresh(brief)
    return brief


def update_existing_brief(
    db: Session,
    brief: ProjectBrief,
    payload: ProjectBriefUpdate,
    updated_by: str = "workspace_owner",
) -> ProjectBrief:
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(brief, field, value)
    brief.is_user_edited = True
    brief.version = (brief.version or 1) + 1
    if brief.approval_status == "Approved":
        brief.approval_status = "Draft"
        brief.approved_by = None
        brief.approved_at = None

    db.flush()
    record_brief_version(
        db=db,
        brief=brief,
        change_note="Edited brief sections",
        created_by=updated_by,
    )
    db.commit()
    db.refresh(brief)
    return brief


def transition_brief_status(
    db: Session,
    brief: ProjectBrief,
    new_status: str,
    actor: str,
    change_note: str | None = None,
    client_feedback: str | None = None,
) -> ProjectBrief:
    brief.approval_status = new_status
    brief.version = (brief.version or 1) + 1
    if new_status == "Approved":
        brief.approved_by = actor
        brief.approved_at = datetime.now(timezone.utc)
    elif new_status == "Draft":
        brief.approved_by = None
        brief.approved_at = None

    if client_feedback is not None:
        brief.client_feedback = client_feedback

    note = change_note or f"Status transitioned to {new_status}"
    db.flush()
    record_brief_version(db=db, brief=brief, change_note=note, created_by=actor)
    db.commit()
    db.refresh(brief)
    return brief
