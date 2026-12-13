from app.database.session import normalize_database_url
from app.services.ai_service import get_ai_service
from tests.test_briefready_api import StubAIService


def test_postgres_url_normalization():
    assert normalize_database_url("postgres://u:p@host:5432/db").startswith("postgresql+psycopg://")
    assert normalize_database_url("postgresql://u:p@host:5432/db").startswith("postgresql+psycopg://")
    assert normalize_database_url("sqlite:///./briefready.db") == "sqlite:///./briefready.db"


def test_multi_user_registration_and_workspace_isolation(client):
    # Register User A
    res_a = client.post(
        "/api/auth/register",
        json={
            "username": "alice_agency",
            "email": "alice@agency.com",
            "full_name": "Alice",
            "password": "StrongPassword!123",
        },
    )
    assert res_a.status_code == 201
    token_a = res_a.json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    # Register User B
    res_b = client.post(
        "/api/auth/register",
        json={
            "username": "bob_studio",
            "email": "bob@studio.com",
            "password": "StrongPassword!456",
        },
    )
    assert res_b.status_code == 201
    token_b = res_b.json()["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # User A creates a project request
    create_res = client.post(
        "/api/requests",
        headers=headers_a,
        json={
            "title": "Alice Private Project",
            "raw_request_text": "Build an e-commerce storefront with Stripe checkout by May 1.",
        },
    )
    assert create_res.status_code == 201
    req_id = create_res.json()["id"]

    # User A sees it; User B does NOT
    list_a = client.get("/api/requests", headers=headers_a).json()
    list_b = client.get("/api/requests", headers=headers_b).json()
    assert len(list_a) == 1
    assert len(list_b) == 0

    # User B cannot access User A's request directly
    get_b = client.get(f"/api/requests/{req_id}", headers=headers_b)
    assert get_b.status_code == 404


def test_client_portal_intake_approval_export_and_scope_risks(client, auth_headers):
    client.app.dependency_overrides[get_ai_service] = lambda: StubAIService(mode="vague")

    # 1. Create a vague, risky request
    create_res = client.post(
        "/api/requests",
        headers=auth_headers,
        json={
            "title": "Vague Portal Project",
            "client_label": "Acme Co",
            "raw_request_text": "Build a modern website quickly with mobile app, web app, AI, and Stripe for $500.",
        },
    )
    assert create_res.status_code == 201
    req_id = create_res.json()["id"]

    # 2. Analyze and check Scope-Risk Detection
    analyze_res = client.post(f"/api/requests/{req_id}/analyze", headers=auth_headers)
    assert analyze_res.status_code == 200

    risk_res = client.get(f"/api/requests/{req_id}/scope-risks", headers=auth_headers)
    assert risk_res.status_code == 200
    risk_data = risk_res.json()
    assert risk_data["overall_risk_level"] in ("High", "Critical")
    assert risk_data["kickoff_ready"] is False
    categories = {r["category"] for r in risk_data["risks"]}
    assert "Missing Deadline" in categories
    assert "Budget Mismatch" in categories

    # 3. Generate Brief & verify initial Draft v1
    brief_res = client.post(f"/api/requests/{req_id}/generate-brief", headers=auth_headers)
    assert brief_res.status_code == 201
    brief_data = brief_res.json()
    assert brief_data["approval_status"] == "Draft"
    assert brief_data["version"] == 1

    # 4. Transition Draft -> In Review
    status_res = client.patch(
        f"/api/requests/{req_id}/brief/status",
        headers=auth_headers,
        json={"approval_status": "In Review", "change_note": "Ready for client review"},
    )
    assert status_res.status_code == 200
    assert status_res.json()["approval_status"] == "In Review"
    assert status_res.json()["version"] == 2

    # 5. Create Client Portal Link & interact publicly without JWT
    link_res = client.post(
        f"/api/requests/{req_id}/portal-links",
        headers=auth_headers,
        json={"client_name": "Acme Stakeholder"},
    )
    assert link_res.status_code == 201
    portal_token = link_res.json()["token"]

    portal_ctx = client.get(f"/api/portal/{portal_token}")
    assert portal_ctx.status_code == 200
    questions = portal_ctx.json()["questions"]
    assert len(questions) >= 1

    # Client submits intake answers
    intake_res = client.post(
        f"/api/portal/{portal_token}/intake",
        json={
            "submitted_by_name": "Acme Stakeholder",
            "target_deadline": "June 15, 2026",
            "budget_range": "$10,000 - $15,000",
            "answers": {questions[0]["id"]: "5 core pages with Stripe checkout"},
            "additional_notes": "Confirmed scope for v1.",
        },
    )
    assert intake_res.status_code == 201

    # Client approves brief via portal
    approve_res = client.post(
        f"/api/portal/{portal_token}/review",
        json={
            "decision": "approve",
            "reviewer_name": "Acme Stakeholder",
            "feedback": "Looks great, approved for kickoff!",
        },
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["approval_status"] == "Approved"
    assert approve_res.json()["approved_by"] == "Acme Stakeholder"
    assert approve_res.json()["version"] == 3

    # Verify version history
    versions_res = client.get(f"/api/requests/{req_id}/brief/versions", headers=auth_headers)
    assert versions_res.status_code == 200
    assert len(versions_res.json()) == 3

    # 6. Export Markdown & PDF
    md_res = client.get(f"/api/requests/{req_id}/brief/export?format=markdown", headers=auth_headers)
    assert md_res.status_code == 200
    assert "# " in md_res.text
    assert "Approved" in md_res.text

    pdf_res = client.get(f"/api/requests/{req_id}/brief/export?format=pdf", headers=auth_headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF")
