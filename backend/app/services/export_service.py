import re
from fpdf import FPDF
from app.models.entities import ProjectBrief
from app.schemas.project import ScopeRiskReport


def safe_filename_slug(title: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", (title or "project-brief").strip()).strip("-").lower()
    return slug[:60] or "project-brief"


def _format_list_md(items: list[str] | None) -> str:
    if not items:
        return "- To be confirmed"
    return "\n".join(f"- {item}" for item in items)


def render_brief_markdown(brief: ProjectBrief, risk_report: ScopeRiskReport | None = None) -> str:
    lines: list[str] = [
        f"# {brief.project_title}",
        "",
        f"**Status:** {brief.approval_status} | **Version:** v{brief.version}",
    ]
    if brief.approved_by:
        lines.append(f"**Approved By:** {brief.approved_by}")
    if brief.client_feedback:
        lines.append(f"**Client Feedback:** {brief.client_feedback}")

    lines.extend([
        "",
        "## 1. Project Overview",
        brief.project_overview or "To be confirmed",
        "",
        "## 2. Project Objectives",
        _format_list_md(brief.project_objectives),
        "",
        "## 3. Confirmed Requirements",
    ])

    if brief.confirmed_requirements:
        for req in brief.confirmed_requirements:
            cat = req.get("category", "Requirement")
            stmt = req.get("statement", "")
            quote = req.get("source_quote", "")
            lines.append(f"- **[{cat}]** {stmt} *(Source: \"{quote}\")*")
    else:
        lines.append("- To be confirmed")

    lines.extend([
        "",
        "## 4. Key Features",
        _format_list_md(brief.key_features),
        "",
        "## 5. Deliverables",
        _format_list_md(brief.deliverables),
        "",
        "## 6. Deliverables Checklist",
    ])

    if brief.deliverables_checklist:
        for item in brief.deliverables_checklist:
            mark = "x" if item.get("completed") else " "
            lines.append(f"- [{mark}] {item.get('item', '')} ({item.get('status', 'To be confirmed')})")
    else:
        lines.append("- [ ] To be confirmed")

    lines.extend([
        "",
        "## 7. Technical Requirements",
        _format_list_md(brief.technical_requirements),
        "",
        "## 8. Timeline & Deadlines",
        brief.timeline_and_deadlines or "To be confirmed",
        "",
        "## 9. Project Constraints",
        _format_list_md(brief.project_constraints),
        "",
        "## 10. Roles & Responsibilities",
        _format_list_md(brief.roles_and_responsibilities),
        "",
        "## 11. Pending Clarifications",
        _format_list_md(brief.pending_clarifications),
        "",
        "## 12. Completion Criteria",
        _format_list_md(brief.completion_criteria),
    ])

    if risk_report is not None:
        lines.extend([
            "",
            "---",
            "",
            f"## Pre-Kickoff Scope-Risk Summary ({risk_report.overall_risk_level} Risk - {risk_report.risk_score}/100)",
            risk_report.summary,
            "",
        ])
        for risk in risk_report.risks:
            lines.append(f"- **[{risk.severity}] {risk.category} - {risk.title}:** {risk.description}")

    return "\n".join(lines).strip() + "\n"


def _latin1_safe(text: str) -> str:
    replacements = {
        "\u2014": "-",
        "\u2013": "-",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2022": "*",
        "\u2192": "->",
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    return text.encode("latin-1", "replace").decode("latin-1")


def render_brief_pdf(brief: ProjectBrief, risk_report: ScopeRiskReport | None = None) -> bytes:
    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    # Title
    pdf.set_font("Helvetica", "B", 18)
    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(pdf.epw, 9, _latin1_safe(brief.project_title))
    pdf.ln(1)

    # Metadata bar
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(90, 90, 90)
    meta = f"Status: {brief.approval_status}   |   Version: v{brief.version}"
    if brief.approved_by:
        meta += f"   |   Approved by: {brief.approved_by}"
    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(pdf.epw, 6, _latin1_safe(meta))
    pdf.set_text_color(20, 20, 20)
    pdf.ln(4)

    def add_section(heading: str, body: str | list[str]) -> None:
        pdf.set_x(pdf.l_margin)
        pdf.set_font("Helvetica", "B", 12)
        pdf.cell(pdf.epw, 7, _latin1_safe(heading), new_x="LMARGIN", new_y="NEXT")
        pdf.set_font("Helvetica", "", 10)
        if isinstance(body, list):
            items = body or ["To be confirmed"]
            for item in items:
                pdf.set_x(pdf.l_margin)
                pdf.multi_cell(pdf.epw, 5.5, _latin1_safe(f"  * {item}"))
        else:
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 5.5, _latin1_safe(body or "To be confirmed"))
        pdf.ln(3)

    add_section("1. Project Overview", brief.project_overview)
    add_section("2. Project Objectives", brief.project_objectives)

    confirmed_lines = [
        f"[{r.get('category', 'Req')}] {r.get('statement', '')}"
        for r in (brief.confirmed_requirements or [])
    ]
    add_section("3. Confirmed Requirements", confirmed_lines)
    add_section("4. Key Features", brief.key_features)
    add_section("5. Deliverables", brief.deliverables)

    checklist_lines = [
        f"[{'x' if c.get('completed') else ' '}] {c.get('item', '')} ({c.get('status', 'To be confirmed')})"
        for c in (brief.deliverables_checklist or [])
    ]
    add_section("6. Deliverables Checklist", checklist_lines)
    add_section("7. Technical Requirements", brief.technical_requirements)
    add_section("8. Timeline & Deadlines", brief.timeline_and_deadlines)
    add_section("9. Project Constraints", brief.project_constraints)
    add_section("10. Roles & Responsibilities", brief.roles_and_responsibilities)
    add_section("11. Pending Clarifications", brief.pending_clarifications)
    add_section("12. Completion Criteria", brief.completion_criteria)

    if risk_report is not None:
        risk_lines = [
            f"[{r.severity}] {r.category} - {r.title}: {r.description}"
            for r in risk_report.risks
        ] or ["No critical scope risks detected."]
        add_section(
            f"Pre-Kickoff Scope Risks ({risk_report.overall_risk_level}, {risk_report.risk_score}/100)",
            risk_lines,
        )

    raw_output = pdf.output()
    return bytes(raw_output)
