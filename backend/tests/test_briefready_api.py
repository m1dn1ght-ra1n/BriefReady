from datetime import datetime, timedelta, timezone
import jwt
import pytest

from app.services.ai_service import (
    AIAnalysisEnvelope,
    AIConflictItem,
    AIExtractedRequirement,
    AIQuestionItem,
    AIScopeEnvelope,
    AIScopeItem,
    AIService,
    AIServiceError,
    get_ai_service,
)


class StubAIService(AIService):
    def __init__(self, mode: str = "complete"):
        super().__init__()
        self.mode = mode

    @property
    def active_provider_label(self) -> str:
        return "stub:test-model"

    def analyze_project_request(self, raw_request_text: str) -> AIAnalysisEnvelope:
        if self.mode == "api_failure":
            raise AIServiceError("AI provider request failed or timed out.")

        if self.mode == "malformed_json":
            self._parse_json_payload("{not-valid-json")

        if self.mode == "hallucinated_quote":
            raw = AIAnalysisEnvelope(
                suggested_title="Hallucination Guard Test",
                overview_confirmed_only="Client requested a landing page.",
                analysis_summary="Testing No-Guess quote verification.",
                requirements=[
                    AIExtractedRequirement(
                        category="Timeline",
                        statement="Must launch by December 31.",
                        status="Confirmed",
                        source_quote="Launch by December 31 guaranteed",
                        reason="Date extracted",
                        vague_terms=[],
                    )
                ],
                clarification_questions=[],
            )
            return self._enforce_no_guess_grounding(raw, raw_request_text)

        if self.mode == "vague":
            raw = AIAnalysisEnvelope(
                suggested_title="Modern Website Request",
                overview_confirmed_only="Client wants a website built quickly.",
                analysis_summary="Highly vague request lacking pages, features, content owner, and deadline.",
                requirements=[
                    AIExtractedRequirement(
                        category="Feature",
                        statement="Build a modern website",
                        status="Unclear",
                        source_quote="Build a modern website quickly",
                        reason="Subjective term 'modern' does not define specific functionality.",
                        vague_terms=["modern"],
                    ),
                    AIExtractedRequirement(
                        category="Timeline",
                        statement="Deliver quickly",
                        status="Unclear",
                        source_quote="quickly",
                        reason="'quickly' is unquantified and lacks a calendar date.",
                        vague_terms=["quickly"],
                    ),
                ],
                clarification_questions=[
                    AIQuestionItem(
                        priority=1,
                        category="Feature",
                        question="How many pages and which specific features does the website need?",
                        rationale="'Modern website' does not define functional scope.",
                        related_quote="Build a modern website quickly",
                    ),
                    AIQuestionItem(
                        priority=2,
                        category="Timeline",
                        question="What exact target launch date does 'quickly' mean?",
                        rationale="No concrete deadline was provided.",
                        related_quote="quickly",
                    ),
                ],
                optional_ai_suggestions=["Consider starting with a 3-page MVP (Home, About, Contact)."],
            )
            return self._enforce_no_guess_grounding(raw, raw_request_text)

        if self.mode == "conflict":
            raw = AIAnalysisEnvelope(
                suggested_title="Conflicting Mobile App Request",
                overview_confirmed_only="Client requested an iOS-only app and also full Android support.",
                analysis_summary="Contradictory platform requirements detected.",
                requirements=[
                    AIExtractedRequirement(
                        category="Technical",
                        statement="Build iOS-only native app, yet also launch on Android simultaneously",
                        status="Unclear",
                        source_quote="strictly iOS only",
                        reason="Contradicts later request for Android release.",
                        vague_terms=[],
                    )
                ],
                conflicts=[
                    AIConflictItem(
                        statement_a="strictly iOS only",
                        statement_b="must also launch on Google Play for Android users on day one",
                        explanation="Client specifies iOS-only while simultaneously requiring day-one Android support.",
                        source_evidence="strictly iOS only",
                        suggested_question="Should v1 target iOS exclusively or both iOS and Android?",
                    )
                ],
                clarification_questions=[
                    AIQuestionItem(
                        priority=1,
                        category="Technical",
                        question="Should v1 target iOS exclusively or both iOS and Android?",
                        rationale="Resolving platform contradiction.",
                        related_quote="strictly iOS only",
                    )
                ],
            )
            return self._enforce_no_guess_grounding(raw, raw_request_text)

        raw = AIAnalysisEnvelope(
            suggested_title="Client Portal MVP",
            overview_confirmed_only="Build a React and FastAPI client portal with Stripe billing.",
            analysis_summary="Well-defined MVP request with clear features, stack, and deadline.",
            requirements=[
                AIExtractedRequirement(
                    category="Objective",
                    statement="Automate client onboarding and invoice payments",
                    status="Confirmed",
                    source_quote="automate client onboarding and invoice payments",
                    reason="Explicitly stated business objective.",
                ),
                AIExtractedRequirement(
                    category="Feature",
                    statement="Role-based login and Stripe checkout",
                    status="Confirmed",
                    source_quote="role-based login and Stripe checkout",
                    reason="Explicitly stated features.",
                ),
                AIExtractedRequirement(
                    category="Deliverable",
                    statement="Deployed web app and source repository",
                    status="Confirmed",
                    source_quote="deployed web app and source repository",
                    reason="Explicitly stated deliverables.",
                ),
                AIExtractedRequirement(
                    category="Timeline",
                    statement="Launch by October 15, 2026",
                    status="Confirmed",
                    source_quote="Launch by October 15, 2026",
                    reason="Exact calendar deadline provided.",
                ),
                AIExtractedRequirement(
                    category="Technical",
                    statement="React frontend and Python FastAPI backend",
                    status="Confirmed",
                    source_quote="React frontend and Python FastAPI backend",
                    reason="Explicitly specified stack.",
                ),
                AIExtractedRequirement(
                    category="Constraint",
                    statement="Budget capped at $6,000",
                    status="Confirmed",
                    source_quote="Budget capped at $6,000",
                    reason="Explicit budget constraint.",
                ),
                AIExtractedRequirement(
                    category="Responsibility",
                    statement="Client will provide brand assets and copy",
                    status="Confirmed",
                    source_quote="Client will provide brand assets and copy",
                    reason="Explicitly assigned client responsibility.",
                ),
                AIExtractedRequirement(
                    category="CompletionCriteria",
                    statement="All end-to-end payment tests passing in staging",
                    status="Confirmed",
                    source_quote="All end-to-end payment tests passing in staging",
                    reason="Explicit acceptance criterion.",
                ),
            ],
            clarification_questions=[],
            optional_ai_suggestions=["Add automated webhook retry handling for Stripe events."],
        )
        return self._enforce_no_guess_grounding(raw, raw_request_text)

    def analyze_scope_creep(self, baseline_text: str, new_request_text: str) -> AIScopeEnvelope:
        return AIScopeEnvelope(
            newly_introduced_requirements=[
                AIScopeItem(
                    item="Multi-currency crypto payments",
                    change_type="New Requirement",
                    evidence="also add cryptocurrency checkout",
                    explanation="Baseline only approved Stripe fiat checkout.",
                )
            ],
            modified_requirements=[],
            clarifications_only=[],
        )


def test_auth_login_me_logout_and_invalid_tokens(client, test_settings):
    bad_res = client.post("/api/auth/login", json={"username": "briefready_demo", "password": "WrongPassword"})
    assert bad_res.status_code == 401

    unauth_res = client.get("/api/requests")
    assert unauth_res.status_code == 401

    ok_res = client.post("/api/auth/login", json={"username": "briefready_demo", "password": "BriefReady@123"})
    assert ok_res.status_code == 200
    token = ok_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    me_res = client.get("/api/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["username"] == "briefready_demo"

    logout_res = client.post("/api/auth/logout", headers=headers)
    assert logout_res.status_code == 200
    after_logout_res = client.get("/api/auth/me", headers=headers)
    assert after_logout_res.status_code == 401

    expired_payload = {
        "sub": "briefready_demo",
        "jti": "expired-jti",
        "exp": int((datetime.now(timezone.utc) - timedelta(minutes=5)).timestamp()),
    }
    expired_token = jwt.encode(expired_payload, test_settings.SECRET_KEY, algorithm=test_settings.ALGORITHM)
    exp_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
    assert exp_res.status_code == 401


def test_invalid_empty_request_rejected(client, auth_headers):
    res = client.post("/api/requests", json={"raw_request_text": "   "}, headers=auth_headers)
    assert res.status_code == 422


def test_complete_request_analysis_and_brief_editing(client, auth_headers):
    client.app.dependency_overrides[get_ai_service] = lambda: StubAIService(mode="complete")

    text = (
        "We want to automate client onboarding and invoice payments. "
        "Include role-based login and Stripe checkout. Deliverables: deployed web app and source repository. "
        "Launch by October 15, 2026 using React frontend and Python FastAPI backend. "
        "Budget capped at $6,000. Client will provide brand assets and copy. "
        "Done when: All end-to-end payment tests passing in staging."
    )
    create_res = client.post(
        "/api/requests",
        json={"raw_request_text": text, "baseline_text": "Stripe checkout and role-based login only."},
        headers=auth_headers,
    )
    assert create_res.status_code == 201
    req_id = create_res.json()["id"]

    analyze_res = client.post(f"/api/requests/{req_id}/analyze", headers=auth_headers)
    assert analyze_res.status_code == 200
    analysis_data = analyze_res.json()
    assert analysis_data["readiness"]["score"] == 100
    assert analysis_data["readiness"]["category"] == "Ready for Scoping"

    brief_gen = client.post(f"/api/requests/{req_id}/generate-brief", headers=auth_headers)
    assert brief_gen.status_code == 201
    assert brief_gen.json()["timeline_and_deadlines"] == "Launch by October 15, 2026"
    assert len(brief_gen.json()["ai_suggestions_separate"]) == 1

    brief_edit = client.put(
        f"/api/requests/{req_id}/brief",
        json={"project_title": "Confirmed Client Portal v1", "timeline_and_deadlines": "October 15, 2026 (Signed Off)"},
        headers=auth_headers,
    )
    assert brief_edit.status_code == 200
    assert brief_edit.json()["project_title"] == "Confirmed Client Portal v1"
    assert brief_edit.json()["is_user_edited"] is True

    scope_res = client.post(
        f"/api/requests/{req_id}/scope-analysis",
        json={"new_request_text": "Please also add cryptocurrency checkout before launch."},
        headers=auth_headers,
    )
    assert scope_res.status_code == 200
    assert scope_res.json()["status"] == "Analyzed"
    assert len(scope_res.json()["newly_introduced_requirements"]) == 1


def test_vague_request_no_guess_mode_and_missing_baseline(client, auth_headers):
    client.app.dependency_overrides[get_ai_service] = lambda: StubAIService(mode="vague")

    create_res = client.post(
        "/api/requests",
        json={"raw_request_text": "Build a modern website quickly for my business."},
        headers=auth_headers,
    )
    req_id = create_res.json()["id"]

    analyze_res = client.post(f"/api/requests/{req_id}/analyze", headers=auth_headers)
    assert analyze_res.status_code == 200
    data = analyze_res.json()
    assert data["readiness"]["score"] < 30
    assert len(data["questions"]) == 2

    brief_res = client.post(f"/api/requests/{req_id}/generate-brief", headers=auth_headers)
    brief = brief_res.json()
    assert brief["timeline_and_deadlines"] == "To be confirmed"
    assert brief["deliverables"] == ["To be confirmed"]
    assert brief["confirmed_requirements"] == []

    scope_res = client.post(
        f"/api/requests/{req_id}/scope-analysis",
        json={"new_request_text": "Can we also add a blog section?"},
        headers=auth_headers,
    )
    assert scope_res.status_code == 200
    assert scope_res.json()["status"] == "Baseline unavailable"


def test_no_guess_guardrail_blocks_hallucinated_quotes(client, auth_headers):
    client.app.dependency_overrides[get_ai_service] = lambda: StubAIService(mode="hallucinated_quote")

    create_res = client.post(
        "/api/requests",
        json={"raw_request_text": "Need a simple landing page for our upcoming product."},
        headers=auth_headers,
    )
    req_id = create_res.json()["id"]

    analyze_res = client.post(f"/api/requests/{req_id}/analyze", headers=auth_headers)
    assert analyze_res.status_code == 200
    timeline_reqs = [r for r in analyze_res.json()["requirements"] if r["category"] == "Timeline"]
    assert timeline_reqs[0]["status"] == "Unclear"
    assert timeline_reqs[0]["source_quote"] is None


def test_conflict_detection(client, auth_headers):
    client.app.dependency_overrides[get_ai_service] = lambda: StubAIService(mode="conflict")

    text = "The mobile app must be strictly iOS only, but must also launch on Google Play for Android users on day one."
    create_res = client.post("/api/requests", json={"raw_request_text": text}, headers=auth_headers)
    req_id = create_res.json()["id"]

    client.post(f"/api/requests/{req_id}/analyze", headers=auth_headers)
    conflicts_res = client.get(f"/api/requests/{req_id}/conflicts", headers=auth_headers)
    assert conflicts_res.status_code == 200
    assert len(conflicts_res.json()) == 1
    assert "strictly iOS only" in conflicts_res.json()[0]["statement_a"]


@pytest.mark.parametrize("failure_mode", ["api_failure", "malformed_json"])
def test_ai_failures_return_clean_502(client, auth_headers, failure_mode):
    client.app.dependency_overrides[get_ai_service] = lambda: StubAIService(mode=failure_mode)

    create_res = client.post(
        "/api/requests",
        json={"raw_request_text": "Build an internal inventory dashboard for warehouse staff."},
        headers=auth_headers,
    )
    req_id = create_res.json()["id"]

    analyze_res = client.post(f"/api/requests/{req_id}/analyze", headers=auth_headers)
    assert analyze_res.status_code == 502
    assert "AI Analysis Service Error" in analyze_res.json()["detail"]
