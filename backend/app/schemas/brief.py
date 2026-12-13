from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator

ApprovalStatus = Literal["Draft", "In Review", "Approved"]


class ConfirmedBriefItem(BaseModel):
    category: str
    statement: str
    source_quote: str


class DeliverableChecklistItem(BaseModel):
    item: str
    status: Literal["Confirmed", "To be confirmed"]
    source_evidence: Optional[str] = None
    completed: bool = False


class ProjectBriefOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    request_id: str
    project_title: str
    project_overview: str
    project_objectives: list[str]
    confirmed_requirements: list[ConfirmedBriefItem]
    key_features: list[str]
    deliverables: list[str]
    deliverables_checklist: list[DeliverableChecklistItem]
    technical_requirements: list[str]
    timeline_and_deadlines: str
    project_constraints: list[str]
    roles_and_responsibilities: list[str]
    pending_clarifications: list[str]
    completion_criteria: list[str]
    ai_suggestions_separate: list[str]
    is_user_edited: bool
    approval_status: str = "Draft"
    version: int = 1
    approved_by: Optional[str] = None
    approved_at: Optional[datetime] = None
    client_feedback: Optional[str] = None
    created_at: datetime
    updated_at: datetime


_LIST_FIELDS = {
    "project_objectives",
    "key_features",
    "deliverables",
    "technical_requirements",
    "project_constraints",
    "roles_and_responsibilities",
    "pending_clarifications",
    "completion_criteria",
    "ai_suggestions_separate",
}


class ProjectBriefUpdate(BaseModel):
    project_title: Optional[str] = Field(None, min_length=1, max_length=255)
    project_overview: Optional[str] = None
    project_objectives: Optional[list[str]] = None
    confirmed_requirements: Optional[list[ConfirmedBriefItem]] = None
    key_features: Optional[list[str]] = None
    deliverables: Optional[list[str]] = None
    deliverables_checklist: Optional[list[DeliverableChecklistItem]] = None
    technical_requirements: Optional[list[str]] = None
    timeline_and_deadlines: Optional[str] = None
    project_constraints: Optional[list[str]] = None
    roles_and_responsibilities: Optional[list[str]] = None
    pending_clarifications: Optional[list[str]] = None
    completion_criteria: Optional[list[str]] = None
    ai_suggestions_separate: Optional[list[str]] = None

    @model_validator(mode="before")
    @classmethod
    def coerce_multiline_strings(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        normalized = dict(data)
        for field in _LIST_FIELDS:
            val = normalized.get(field)
            if isinstance(val, str):
                lines = [line.strip() for line in val.splitlines() if line.strip()]
                normalized[field] = lines or ["To be confirmed"]
        if isinstance(normalized.get("confirmed_requirements"), str):
            # Ignore raw string override for structured confirmed_requirements
            normalized.pop("confirmed_requirements")
        return normalized


class BriefStatusUpdate(BaseModel):
    approval_status: ApprovalStatus
    change_note: Optional[str] = Field(None, max_length=255)


class BriefVersionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    brief_id: str
    version_number: int
    approval_status: str
    snapshot: dict
    change_note: str
    created_by: str
    created_at: datetime


class PortalLinkCreate(BaseModel):
    client_name: Optional[str] = Field(None, max_length=120)
    client_email: Optional[str] = Field(None, max_length=255)
    can_submit_intake: bool = True
    can_approve_brief: bool = True
    expires_in_days: Optional[int] = Field(30, ge=1, le=365)


class PortalLinkOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    request_id: str
    token: str
    client_name: Optional[str] = None
    client_email: Optional[str] = None
    can_submit_intake: bool
    can_approve_brief: bool
    is_active: bool
    expires_at: Optional[datetime] = None
    last_accessed_at: Optional[datetime] = None
    created_at: datetime


class ClientIntakeCreate(BaseModel):
    submitted_by_name: str = Field(..., min_length=1, max_length=120)
    submitted_by_email: Optional[str] = Field(None, max_length=255)
    target_deadline: Optional[str] = Field(None, max_length=120)
    budget_range: Optional[str] = Field(None, max_length=120)
    answers: dict[str, str] = Field(default_factory=dict)
    additional_notes: Optional[str] = Field(None, max_length=10000)


class ClientIntakeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    request_id: str
    portal_link_id: Optional[str] = None
    submitted_by_name: str
    submitted_by_email: Optional[str] = None
    target_deadline: Optional[str] = None
    budget_range: Optional[str] = None
    answers: dict[str, str]
    additional_notes: Optional[str] = None
    created_at: datetime


class ClientBriefReviewRequest(BaseModel):
    decision: Literal["approve", "request_changes"]
    reviewer_name: str = Field(..., min_length=1, max_length=120)
    feedback: Optional[str] = Field(None, max_length=5000)


class PortalQuestionItem(BaseModel):
    id: str
    priority: int
    category: str
    question: str
    rationale: str
    is_resolved: bool


class PortalContextOut(BaseModel):
    request_id: str
    project_title: str
    client_label: Optional[str] = None
    status: str
    can_submit_intake: bool
    can_approve_brief: bool
    client_name: Optional[str] = None
    questions: list[PortalQuestionItem] = Field(default_factory=list)
    brief: Optional[ProjectBriefOut] = None
    versions: list[BriefVersionOut] = Field(default_factory=list)
    submissions: list[ClientIntakeOut] = Field(default_factory=list)
