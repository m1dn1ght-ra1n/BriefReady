from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ClassificationStatus = Literal["Confirmed", "Unclear", "Missing"]
RequirementCategory = Literal[
    "Objective",
    "Feature",
    "Deliverable",
    "Timeline",
    "Technical",
    "Constraint",
    "Responsibility",
    "CompletionCriteria",
]


class ProjectRequestCreate(BaseModel):
    title: Optional[str] = Field(None, max_length=200, examples=["E-Commerce Storefront MVP"])
    client_label: Optional[str] = Field(None, max_length=120, examples=["Acme Retail"])
    raw_request_text: str = Field(
        ...,
        min_length=10,
        max_length=25000,
        examples=["We need a modern website with user login and Stripe checkout by June 15."],
    )
    baseline_text: Optional[str] = Field(
        None,
        max_length=25000,
        description="Optional approved baseline scope for future scope-creep comparison.",
    )

    @model_validator(mode="before")
    @classmethod
    def accept_frontend_text_aliases(cls, data: Any) -> Any:
        if isinstance(data, dict) and not data.get("raw_request_text"):
            alias = data.get("raw_text") or data.get("request_text") or data.get("content")
            if alias:
                data = {**data, "raw_request_text": alias}
        return data

    @field_validator("raw_request_text")
    @classmethod
    def validate_non_whitespace(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 10:
            raise ValueError("Project request text must contain at least 10 non-whitespace characters.")
        return cleaned


class ProjectRequestSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    client_label: Optional[str]
    status: str
    ai_provider_used: Optional[str]
    created_at: datetime
    updated_at: datetime


class ProjectRequestDetail(ProjectRequestSummary):
    raw_request_text: str
    analysis_summary: Optional[str]
    has_baseline: bool = False


class RequirementItemOut(BaseModel):
    id: str
    category: str
    statement: str
    status: ClassificationStatus
    source_quote: Optional[str]
    reason: str
    vague_terms: list[str] = Field(default_factory=list)


class ClarificationQuestionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    priority: int
    category: str
    question: str
    rationale: str
    related_quote: Optional[str]
    is_resolved: bool


class ConflictRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    statement_a: str
    statement_b: str
    explanation: str
    source_evidence: str
    suggested_question: str


class ReadinessScoreOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    score: int = Field(..., ge=0, le=100)
    category: str
    explanation: str
    dimension_breakdown: dict[str, int]
    missing_factors: list[str]
    calculated_at: datetime


class AnalysisTriggerRequest(BaseModel):
    force_refresh: bool = Field(
        default=False,
        description="Set to true to re-run AI analysis even if cached results exist.",
    )


class FullAnalysisResponse(BaseModel):
    request_id: str
    status: str
    cached: bool
    ai_provider_used: Optional[str]
    analysis_summary: Optional[str]
    requirements: list[RequirementItemOut]
    questions: list[ClarificationQuestionOut]
    readiness: ReadinessScoreOut
    conflicts: list[ConflictRecordOut]


class ScopeAnalysisRequest(BaseModel):
    new_request_text: str = Field(
        ...,
        min_length=10,
        max_length=25000,
        description="Updated or follow-up client message to compare against the approved baseline.",
    )
    baseline_text: Optional[str] = Field(
        None,
        max_length=25000,
        description="Optional baseline override if not already stored on the project request.",
    )


class ScopeChangeItem(BaseModel):
    item: str
    change_type: Literal["New Requirement", "Modified Requirement", "Clarification Only"]
    evidence: str
    explanation: str


class ScopeAnalysisResponse(BaseModel):
    request_id: str
    status: Literal["Analyzed", "Baseline unavailable"]
    message: str
    baseline_excerpt: Optional[str] = None
    newly_introduced_requirements: list[ScopeChangeItem] = Field(default_factory=list)
    modified_requirements: list[ScopeChangeItem] = Field(default_factory=list)
    clarifications_only: list[ScopeChangeItem] = Field(default_factory=list)


RiskCategory = Literal[
    "Missing Deadline",
    "Undefined Deliverable",
    "Budget Mismatch",
    "Unresolved Clarification",
    "Requirement Conflict",
]
RiskSeverity = Literal["High", "Medium", "Low"]


class ScopeRiskItem(BaseModel):
    id: str
    category: RiskCategory
    severity: RiskSeverity
    title: str
    description: str
    evidence: Optional[str] = None
    recommendation: str


class ScopeRiskReport(BaseModel):
    request_id: str
    overall_risk_level: Literal["Low", "Medium", "High", "Critical"]
    risk_score: int = Field(..., ge=0, le=100)
    kickoff_ready: bool
    summary: str
    risks: list[ScopeRiskItem] = Field(default_factory=list)
