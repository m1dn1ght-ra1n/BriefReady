import secrets
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.session import get_db
from app.models.entities import (
    ClarificationQuestion,
    ClientIntakeSubmission,
    ClientPortalLink,
)
from app.routes.requests import get_request_or_404
from app.schemas.auth import MessageResponse
from app.schemas.brief import (
    BriefVersionOut,
    ClientBriefReviewRequest,
    ClientIntakeCreate,
    ClientIntakeOut,
    PortalContextOut,
    PortalLinkCreate,
    PortalLinkOut,
    PortalQuestionItem,
    ProjectBriefOut,
)
from app.services.brief_service import transition_brief_status

workspace_portal_router = APIRouter(
    prefix="/requests/{request_id}",
    tags=["Client Intake Portal"],
    dependencies=[Depends(get_current_user)],
)
public_portal_router = APIRouter(prefix="/portal", tags=["Public Client Portal"])


def _ensure_aware_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _get_active_portal_link_or_404(db: Session, token: str) -> ClientPortalLink:
    link = db.scalar(select(ClientPortalLink).where(ClientPortalLink.token == token))
    if link is None or not link.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This client portal link is invalid or has been revoked.",
        )
    if link.expires_at is not None and _ensure_aware_utc(link.expires_at) < datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="This client portal link has expired.",
        )
    link.last_accessed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(link)
    return link


@workspace_portal_router.post("/portal-links", response_model=PortalLinkOut, status_code=status.HTTP_201_CREATED)
def create_portal_link(
    request_id: str,
    payload: PortalLinkCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> PortalLinkOut:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    expires_at = (
        datetime.now(timezone.utc) + timedelta(days=payload.expires_in_days)
        if payload.expires_in_days
        else None
    )
    link = ClientPortalLink(
        request_id=project_req.id,
        token=secrets.token_urlsafe(24),
        client_name=(payload.client_name or "").strip() or project_req.client_label,
        client_email=(payload.client_email or "").strip() or None,
        can_submit_intake=payload.can_submit_intake,
        can_approve_brief=payload.can_approve_brief,
        is_active=True,
        expires_at=expires_at,
    )
    db.add(link)
    db.commit()
    db.refresh(link)
    return PortalLinkOut.model_validate(link)


@workspace_portal_router.get("/portal-links", response_model=list[PortalLinkOut])
def list_portal_links(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> list[PortalLinkOut]:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    links = sorted(project_req.portal_links, key=lambda x: x.created_at, reverse=True)
    return [PortalLinkOut.model_validate(link) for link in links]


@workspace_portal_router.delete("/portal-links/{link_id}", response_model=MessageResponse)
def revoke_portal_link(
    request_id: str,
    link_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> MessageResponse:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    link = db.get(ClientPortalLink, link_id)
    if link is None or link.request_id != project_req.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Portal link not found.")
    link.is_active = False
    db.commit()
    return MessageResponse(message="Portal link revoked.")


@workspace_portal_router.get("/intake-submissions", response_model=list[ClientIntakeOut])
def list_intake_submissions(
    request_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
) -> list[ClientIntakeOut]:
    project_req = get_request_or_404(db, request_id, user_id=current_user["user_id"])
    subs = sorted(project_req.intake_submissions, key=lambda x: x.created_at, reverse=True)
    return [ClientIntakeOut.model_validate(s) for s in subs]


@public_portal_router.get("/{token}", response_model=PortalContextOut)
def get_portal_context(token: str, db: Session = Depends(get_db)) -> PortalContextOut:
    link = _get_active_portal_link_or_404(db, token)
    project_req = link.project_request
    brief = project_req.project_brief
    questions = sorted(project_req.questions, key=lambda q: q.priority)
    versions = list(brief.versions) if brief else []
    submissions = sorted(project_req.intake_submissions, key=lambda s: s.created_at, reverse=True)

    return PortalContextOut(
        request_id=project_req.id,
        project_title=brief.project_title if brief else project_req.title,
        client_label=project_req.client_label,
        status=project_req.status,
        can_submit_intake=link.can_submit_intake,
        can_approve_brief=link.can_approve_brief,
        client_name=link.client_name,
        questions=[
            PortalQuestionItem(
                id=q.id,
                priority=q.priority,
                category=q.category,
                question=q.question,
                rationale=q.rationale,
                is_resolved=q.is_resolved,
            )
            for q in questions
        ],
        brief=ProjectBriefOut.model_validate(brief) if brief else None,
        versions=[BriefVersionOut.model_validate(v) for v in versions],
        submissions=[ClientIntakeOut.model_validate(s) for s in submissions],
    )


@public_portal_router.post("/{token}/intake", response_model=ClientIntakeOut, status_code=status.HTTP_201_CREATED)
def submit_client_intake(
    token: str,
    payload: ClientIntakeCreate,
    db: Session = Depends(get_db),
) -> ClientIntakeOut:
    link = _get_active_portal_link_or_404(db, token)
    if not link.can_submit_intake:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Intake submissions are disabled for this portal link.",
        )

    project_req = link.project_request
    cleaned_answers = {k: v.strip() for k, v in payload.answers.items() if v and v.strip()}

    submission = ClientIntakeSubmission(
        request_id=project_req.id,
        portal_link_id=link.id,
        submitted_by_name=payload.submitted_by_name.strip(),
        submitted_by_email=(payload.submitted_by_email or "").strip() or None,
        target_deadline=(payload.target_deadline or "").strip() or None,
        budget_range=(payload.budget_range or "").strip() or None,
        answers=cleaned_answers,
        additional_notes=(payload.additional_notes or "").strip() or None,
    )
    db.add(submission)

    # Mark answered clarification questions as resolved
    questions_by_id: dict[str, ClarificationQuestion] = {q.id: q for q in project_req.questions}
    note_lines = [f"\n\n--- Client Intake Update ({submission.submitted_by_name}) ---"]
    if submission.target_deadline:
        note_lines.append(f"Target Deadline: {submission.target_deadline}")
    if submission.budget_range:
        note_lines.append(f"Budget Range: {submission.budget_range}")

    for q_key, answer_text in cleaned_answers.items():
        if q_key in questions_by_id:
            q_obj = questions_by_id[q_key]
            q_obj.is_resolved = True
            note_lines.append(f"Q: {q_obj.question}\nA: {answer_text}")
        else:
            note_lines.append(f"{q_key}: {answer_text}")

    if submission.additional_notes:
        note_lines.append(f"Additional Notes: {submission.additional_notes}")

    project_req.raw_request_text = (project_req.raw_request_text or "").rstrip() + "\n" + "\n".join(note_lines)

    db.commit()
    db.refresh(submission)
    return ClientIntakeOut.model_validate(submission)


@public_portal_router.post("/{token}/review", response_model=ProjectBriefOut)
def review_brief_via_portal(
    token: str,
    payload: ClientBriefReviewRequest,
    db: Session = Depends(get_db),
) -> ProjectBriefOut:
    link = _get_active_portal_link_or_404(db, token)
    if not link.can_approve_brief:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Brief approval is disabled for this portal link.",
        )

    project_req = link.project_request
    brief = project_req.project_brief
    if brief is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No project brief is available for review yet.",
        )

    reviewer = payload.reviewer_name.strip()
    feedback = (payload.feedback or "").strip() or None

    if payload.decision == "approve":
        updated = transition_brief_status(
            db=db,
            brief=brief,
            new_status="Approved",
            actor=reviewer,
            change_note=f"Approved by client ({reviewer})",
            client_feedback=feedback,
        )
    else:
        updated = transition_brief_status(
            db=db,
            brief=brief,
            new_status="Draft",
            actor=reviewer,
            change_note=f"Changes requested by client ({reviewer})",
            client_feedback=feedback or "Changes requested via client portal.",
        )

    return ProjectBriefOut.model_validate(updated)
