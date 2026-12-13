import re
from app.models.entities import ProjectRequest
from app.schemas.project import ScopeRiskItem, ScopeRiskReport

_VAGUE_TIMELINE_RE = re.compile(
    r"\b(asap|soon|quickly|fast|urgent|tbd|flexible|whenever|rush)\b", re.IGNORECASE
)
_CONCRETE_DATE_RE = re.compile(
    r"(\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b"
    r"|\b\d{4}-\d{2}-\d{2}\b"
    r"|\b\d{1,2}/\d{1,2}(?:/\d{2,4})?\b"
    r"|\b\d+\s+(?:days?|weeks?|months?)\b"
    r"|\bq[1-4]\s*\d{4}\b)",
    re.IGNORECASE,
)
_BUDGET_RE = re.compile(
    r"(\$\s?[\d,]+(?:\.\d{1,2})?(?:\s*[kKmM])?|\b\d+(?:,\d{3})+\s*(?:usd|eur|gbp|dollars?)\b|\bbudget\b)",
    re.IGNORECASE,
)
_LOW_BUDGET_NUM_RE = re.compile(r"\$\s?([\d,]+)(?:\s*([kK]))?")
_VAGUE_SCOPE_RE = re.compile(
    r"\b(modern|user-friendly|intuitive|clean ui|scalable|seamless|robust|etc\.?|and more|similar to)\b",
    re.IGNORECASE,
)
_COMPLEX_TECH_RE = re.compile(
    r"\b(ios|android|mobile app|web app|stripe|payment|ai|machine learning|real-time|websocket|admin dashboard|multi-tenant|sso)\b",
    re.IGNORECASE,
)


def analyze_scope_risks(project_req: ProjectRequest) -> ScopeRiskReport:
    raw_text = project_req.raw_request_text or ""
    intake_deadlines = [s.target_deadline for s in project_req.intake_submissions if s.target_deadline]
    intake_budgets = [s.budget_range for s in project_req.intake_submissions if s.budget_range]
    combined_text = "\n".join([raw_text, *intake_deadlines, *intake_budgets])

    risks: list[ScopeRiskItem] = []
    idx = 1

    def add_risk(
        category: str,
        severity: str,
        title: str,
        description: str,
        recommendation: str,
        evidence: str | None = None,
    ) -> None:
        nonlocal idx
        risks.append(
            ScopeRiskItem(
                id=f"risk-{idx}",
                category=category,  # type: ignore[arg-type]
                severity=severity,  # type: ignore[arg-type]
                title=title,
                description=description,
                evidence=evidence,
                recommendation=recommendation,
            )
        )
        idx += 1

    # 1. Missing or Vague Deadlines
    confirmed_timelines = [
        r for r in project_req.requirements
        if r.category == "Timeline" and r.classification and r.classification.status == "Confirmed"
    ]
    has_concrete_date = bool(_CONCRETE_DATE_RE.search(combined_text)) or bool(intake_deadlines)
    vague_time_match = _VAGUE_TIMELINE_RE.search(raw_text)

    if not confirmed_timelines and not has_concrete_date:
        add_risk(
            category="Missing Deadline",
            severity="High",
            title="No concrete launch date or milestone schedule",
            description="Discovery notes do not specify a target launch date, delivery window, or milestone schedule.",
            evidence=vague_time_match.group(0) if vague_time_match else None,
            recommendation="Confirm a calendar launch date and intermediate review milestones before kickoff.",
        )
    elif vague_time_match and not has_concrete_date:
        add_risk(
            category="Missing Deadline",
            severity="Medium",
            title="Unquantified timeline language detected",
            description=f"Timeline relies on subjective phrasing ('{vague_time_match.group(0)}') without a fixed date.",
            evidence=vague_time_match.group(0),
            recommendation="Replace subjective urgency terms with a specific target date or sprint duration.",
        )

    # 2. Undefined Deliverables / Vague Scope
    confirmed_deliverables = [
        r for r in project_req.requirements
        if r.category == "Deliverable" and r.classification and r.classification.status == "Confirmed"
    ]
    unclear_reqs = [
        r for r in project_req.requirements
        if r.classification and r.classification.status == "Unclear"
    ]
    vague_scope_matches = sorted({m.group(0).lower() for m in _VAGUE_SCOPE_RE.finditer(raw_text)})

    if not confirmed_deliverables and project_req.status == "analyzed":
        add_risk(
            category="Undefined Deliverable",
            severity="High",
            title="No confirmed concrete deliverables",
            description="No explicit, verifiable deliverables were confirmed in the client request.",
            recommendation="Define exact handoff artifacts (e.g., Figma prototypes, deployed web app, API docs).",
        )

    if unclear_reqs or vague_scope_matches:
        terms_preview = ", ".join(vague_scope_matches[:4]) if vague_scope_matches else "ambiguous requirements"
        add_risk(
            category="Undefined Deliverable",
            severity="Medium" if len(unclear_reqs) <= 2 else "High",
            title="Subjective or ambiguous scope terminology",
            description=f"Detected {len(unclear_reqs)} unclear requirement(s) and vague terms ({terms_preview}).",
            evidence=terms_preview,
            recommendation="Convert subjective adjectives into measurable acceptance criteria.",
        )

    # 3. Budget Mismatch / Missing Budget
    has_budget_mention = bool(_BUDGET_RE.search(combined_text)) or bool(intake_budgets)
    complex_matches = sorted({m.group(0).lower() for m in _COMPLEX_TECH_RE.finditer(raw_text)})

    if not has_budget_mention:
        add_risk(
            category="Budget Mismatch",
            severity="Medium",
            title="No budget range or financial constraint specified",
            description="Discovery notes omit budget limits, creating risk of misaligned architectural scope.",
            recommendation="Confirm approved budget range or fixed-price ceiling prior to estimation.",
        )
    else:
        # Check for low-budget vs high-complexity mismatch
        amount_match = _LOW_BUDGET_NUM_RE.search(combined_text)
        if amount_match:
            raw_num = int(amount_match.group(1).replace(",", ""))
            if amount_match.group(2):
                raw_num *= 1000
            if raw_num < 3000 and len(complex_matches) >= 3:
                add_risk(
                    category="Budget Mismatch",
                    severity="High",
                    title="Budget-to-scope complexity mismatch",
                    description=(
                        f"Stated budget (~${raw_num:,}) appears tight relative to {len(complex_matches)} "
                        f"complex capabilities ({', '.join(complex_matches[:4])})."
                    ),
                    evidence=amount_match.group(0),
                    recommendation="Prioritize an MVP feature subset or adjust the project budget before kickoff.",
                )

    # 4. Unresolved Clarifications
    open_questions = [q for q in project_req.questions if not q.is_resolved]
    if open_questions:
        add_risk(
            category="Unresolved Clarification",
            severity="High" if len(open_questions) >= 3 else "Medium",
            title=f"{len(open_questions)} open clarification question(s)",
            description="Client has not yet answered all critical discovery questions.",
            evidence=open_questions[0].question,
            recommendation="Share the Client Intake Portal link so the client can resolve open questions.",
        )

    # 5. Requirement Conflicts
    if project_req.conflicts:
        add_risk(
            category="Requirement Conflict",
            severity="High",
            title=f"{len(project_req.conflicts)} contradictory requirement(s) detected",
            description="Client notes contain conflicting statements that must be reconciled before build.",
            evidence=project_req.conflicts[0].explanation,
            recommendation="Confirm which requirement takes precedence and update the brief.",
        )

    # Compute overall score & level
    severity_weights = {"High": 25, "Medium": 14, "Low": 6}
    risk_score = min(100, sum(severity_weights.get(r.severity, 10) for r in risks))

    if risk_score >= 70:
        overall_level = "Critical"
    elif risk_score >= 45:
        overall_level = "High"
    elif risk_score >= 20:
        overall_level = "Medium"
    else:
        overall_level = "Low"

    high_count = sum(1 for r in risks if r.severity == "High")
    kickoff_ready = high_count == 0 and risk_score < 35

    if not risks:
        summary = "No significant scope risks detected. Project requirements are clear for kickoff."
    else:
        summary = (
            f"Detected {len(risks)} scope risk(s) ({high_count} high-severity). "
            + ("Ready for kickoff after minor checks." if kickoff_ready else "Resolve high-severity risks before kickoff.")
        )

    return ScopeRiskReport(
        request_id=project_req.id,
        overall_risk_level=overall_level,  # type: ignore[arg-type]
        risk_score=risk_score,
        kickoff_ready=kickoff_ready,
        summary=summary,
        risks=risks,
    )
