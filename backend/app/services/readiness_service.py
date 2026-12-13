from app.models.entities import ExtractedRequirement, ReadinessScore

DIMENSION_WEIGHTS: dict[str, int] = {
    "Objective": 15,
    "Feature": 20,
    "Deliverable": 15,
    "Timeline": 15,
    "Technical": 10,
    "Responsibility": 10,
    "CompletionCriteria": 10,
    "Constraint": 5,
}


def compute_readiness_score(
    request_id: str,
    requirements: list[ExtractedRequirement],
    conflict_count: int,
    unresolved_question_count: int,
) -> ReadinessScore:
    by_cat: dict[str, list[str]] = {k: [] for k in DIMENSION_WEIGHTS}
    for req in requirements:
        status = req.classification.status if req.classification else "Missing"
        if req.category in by_cat:
            by_cat[req.category].append(status)

    breakdown: dict[str, int] = {}
    missing_factors: list[str] = []
    raw_total = 0

    for category, weight in DIMENSION_WEIGHTS.items():
        statuses = by_cat.get(category, [])
        if not statuses or all(s == "Missing" for s in statuses):
            earned = 0
            missing_factors.append(f"{category}: No confirmed information provided")
        else:
            confirmed_count = sum(1 for s in statuses if s == "Confirmed")
            unclear_count = sum(1 for s in statuses if s == "Unclear")
            ratio = (confirmed_count * 1.0 + unclear_count * 0.4) / len(statuses)
            earned = round(weight * ratio)
            if unclear_count > 0:
                missing_factors.append(f"{category}: Contains {unclear_count} unclear item(s) needing clarification")

        breakdown[category] = earned
        raw_total += earned

    conflict_penalty = min(15, conflict_count * 5)
    question_penalty = min(10, max(0, unresolved_question_count - 2) * 2)
    final_score = max(0, min(100, raw_total - conflict_penalty - question_penalty))

    if conflict_count > 0:
        missing_factors.append(f"Conflicts: {conflict_count} contradiction(s) detected (-{conflict_penalty} pts)")

    if final_score >= 80:
        band = "Ready for Scoping"
    elif final_score >= 55:
        band = "Needs Clarification"
    elif final_score >= 30:
        band = "Incomplete Request"
    else:
        band = "High Ambiguity / Not Ready"

    confirmed_total = sum(
        1 for r in requirements if r.classification and r.classification.status == "Confirmed"
    )
    unclear_total = sum(
        1 for r in requirements if r.classification and r.classification.status == "Unclear"
    )
    missing_total = sum(
        1 for r in requirements if r.classification and r.classification.status == "Missing"
    )

    explanation = (
        f"Score {final_score}/100 ({band}): {confirmed_total} confirmed, "
        f"{unclear_total} unclear, and {missing_total} missing requirement item(s) evaluated across "
        f"8 weighted project dimensions"
        + (f", with a -{conflict_penalty} penalty for {conflict_count} conflict(s)." if conflict_count else ".")
    )

    return ReadinessScore(
        request_id=request_id,
        score=final_score,
        category=band,
        explanation=explanation,
        dimension_breakdown=breakdown,
        missing_factors=missing_factors,
    )
