import json
import logging
from typing import Any, Optional
from fastapi import HTTPException, status
from pydantic import BaseModel, Field, ValidationError

from app.core.config import Settings, get_settings
from app.schemas.project import ClassificationStatus, RequirementCategory

logger = logging.getLogger("briefready.ai")


class AIExtractedRequirement(BaseModel):
    category: RequirementCategory
    statement: str = Field(..., min_length=2)
    status: ClassificationStatus
    source_quote: Optional[str] = None
    reason: str = Field(..., min_length=2)
    vague_terms: list[str] = Field(default_factory=list)


class AIConflictItem(BaseModel):
    statement_a: str
    statement_b: str
    explanation: str
    source_evidence: str
    suggested_question: str


class AIQuestionItem(BaseModel):
    priority: int = Field(default=1, ge=1, le=5)
    category: str
    question: str
    rationale: str
    related_quote: Optional[str] = None


class AIAnalysisEnvelope(BaseModel):
    suggested_title: str
    overview_confirmed_only: str
    analysis_summary: str
    requirements: list[AIExtractedRequirement]
    conflicts: list[AIConflictItem] = Field(default_factory=list)
    clarification_questions: list[AIQuestionItem] = Field(default_factory=list)
    optional_ai_suggestions: list[str] = Field(default_factory=list)


class AIScopeItem(BaseModel):
    item: str
    change_type: str
    evidence: str
    explanation: str


class AIScopeEnvelope(BaseModel):
    newly_introduced_requirements: list[AIScopeItem] = Field(default_factory=list)
    modified_requirements: list[AIScopeItem] = Field(default_factory=list)
    clarifications_only: list[AIScopeItem] = Field(default_factory=list)


ANALYSIS_SYSTEM_PROMPT = """
You are BriefReady's strict requirements analyst operating in NO-GUESS MODE.

CRITICAL RULES:
1. NEVER invent, assume, or extrapolate requirements, deadlines, tech stacks, budgets, pages, roles, or deliverables that are not explicitly written in the client's text.
2. Every item marked "Confirmed" MUST include an exact, verbatim `source_quote` copied substring-for-substring from the client text.
3. If an item is mentioned using vague or subjective language (e.g., "modern", "quickly", "ASAP", "simple", "user-friendly", "scalable", "few pages"), classify it as "Unclear", include the exact `source_quote`, list the vague words in `vague_terms`, and explain what is ambiguous.
4. For standard project dimensions NOT mentioned anywhere in the text (e.g., Objective, Feature, Deliverable, Timeline, Technical, Constraint, Responsibility, CompletionCriteria), emit an item with status "Missing", `source_quote`: null, and explain what decision is missing.
5. Only report a conflict in `conflicts` if two parts of the client text genuinely contradict each other, backed by verbatim quotes.
6. Generate concise, non-repetitive, high-value `clarification_questions` ordered by priority (1 = highest) targeting Missing, Unclear, or Conflicting items.
7. Put any helpful recommendations or industry ideas ONLY in `optional_ai_suggestions`, never inside requirements.

Return ONLY valid JSON matching the required schema.
""".strip()

SCOPE_SYSTEM_PROMPT = """
You are BriefReady's Scope Creep Analyst operating in NO-GUESS MODE.
Compare the APPROVED BASELINE SCOPE against the NEW CLIENT REQUEST.
Categorize each difference strictly into:
- "New Requirement": features, deliverables, or constraints absent from the baseline.
- "Modified Requirement": changes to deadlines, quantities, platforms, or specifications in the baseline.
- "Clarification Only": added detail that elaborates on an existing baseline item without expanding scope.
Provide exact verbatim evidence from the texts. Never invent scope changes.
Return ONLY valid JSON matching the required schema.
""".strip()


class AIServiceError(Exception):
    """Domain exception for upstream AI failures or invalid responses."""


class AIService:
    def __init__(self, settings: Optional[Settings] = None) -> None:
        self.settings = settings or get_settings()

    @property
    def active_provider_label(self) -> str:
        provider = self.settings.AI_PROVIDER.lower().strip()
        if provider == "openai":
            return f"openai:{self.settings.OPENAI_MODEL}"
        return f"gemini:{self.settings.GEMINI_MODEL}"

    def _call_provider_json(self, system_prompt: str, user_prompt: str, schema_cls: type[BaseModel]) -> str:
        provider = self.settings.AI_PROVIDER.lower().strip()
        if provider == "gemini":
            return self._call_gemini(system_prompt, user_prompt, schema_cls)
        if provider == "openai":
            return self._call_openai(system_prompt, user_prompt)
        raise AIServiceError(f"Unsupported AI_PROVIDER configured: {provider}")

    @staticmethod
    def _strip_schema_defaults(obj: Any) -> Any:
        if isinstance(obj, dict):
            return {k: AIService._strip_schema_defaults(v) for k, v in obj.items() if k != "default"}
        if isinstance(obj, list):
            return [AIService._strip_schema_defaults(item) for item in obj]
        return obj

    def _call_gemini(self, system_prompt: str, user_prompt: str, schema_cls: type[BaseModel]) -> str:
        if not self.settings.GEMINI_API_KEY:
            raise AIServiceError("GEMINI_API_KEY is not configured in environment variables.")
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(
                api_key=self.settings.GEMINI_API_KEY,
                http_options={"timeout": int(self.settings.AI_TIMEOUT_SECONDS * 1000)},
            )
            response_schema = self._strip_schema_defaults(schema_cls.model_json_schema())
            response = client.models.generate_content(
                model=self.settings.GEMINI_MODEL,
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    response_mime_type="application/json",
                    response_schema=response_schema,
                    temperature=0.1,
                ),
            )
            if not response or not response.text:
                raise AIServiceError("Empty response received from Gemini API.")
            return response.text
        except AIServiceError:
            raise
        except Exception as exc:
            logger.error("Gemini API call failed (%s): %s", type(exc).__name__, exc)
            raise AIServiceError(f"Gemini API request failed ({type(exc).__name__}): {exc}") from exc

    def _call_openai(self, system_prompt: str, user_prompt: str) -> str:
        if not self.settings.OPENAI_API_KEY:
            raise AIServiceError("OPENAI_API_KEY is not configured in environment variables.")
        try:
            from openai import OpenAI

            client = OpenAI(
                api_key=self.settings.OPENAI_API_KEY,
                timeout=self.settings.AI_TIMEOUT_SECONDS,
                max_retries=self.settings.AI_MAX_RETRIES,
            )
            response = client.chat.completions.create(
                model=self.settings.OPENAI_MODEL,
                response_format={"type": "json_object"},
                temperature=0.1,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            )
            content = response.choices[0].message.content if response.choices else None
            if not content:
                raise AIServiceError("Empty response received from OpenAI API.")
            return content
        except AIServiceError:
            raise
        except Exception as exc:
            logger.error("OpenAI API call failed (%s): %s", type(exc).__name__, exc)
            raise AIServiceError(f"OpenAI API request failed ({type(exc).__name__}): {exc}") from exc

    @staticmethod
    def _parse_json_payload(raw_text: str) -> dict[str, Any]:
        cleaned = raw_text.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.strip("`")
            if cleaned.startswith("json"):
                cleaned = cleaned[4:].strip()
        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError as exc:
            raise AIServiceError("Malformed JSON returned by AI provider.") from exc
        if not isinstance(data, dict):
            raise AIServiceError("AI response root must be a JSON object.")
        return data

    @staticmethod
    def _enforce_no_guess_grounding(envelope: AIAnalysisEnvelope, original_text: str) -> AIAnalysisEnvelope:
        normalized_source = " ".join(original_text.lower().split())

        for req in envelope.requirements:
            if req.status == "Missing":
                req.source_quote = None
                continue

            quote = (req.source_quote or "").strip()
            normalized_quote = " ".join(quote.lower().split())

            if not quote or normalized_quote not in normalized_source:
                req.source_quote = None
                if req.status == "Confirmed":
                    req.status = "Unclear"
                    req.reason = (
                        f"{req.reason} [No-Guess Guardrail: Downgraded from Confirmed because "
                        "exact verbatim evidence could not be verified in the original text.]"
                    )

        verified_conflicts: list[AIConflictItem] = []
        for conflict in envelope.conflicts:
            ev_norm = " ".join(conflict.source_evidence.lower().split())
            if ev_norm and any(
                part.strip() and part.strip() in normalized_source
                for part in ev_norm.split('"')
                if len(part.strip()) > 4
            ) or ev_norm in normalized_source:
                verified_conflicts.append(conflict)
        envelope.conflicts = verified_conflicts
        return envelope

    def analyze_project_request(self, raw_request_text: str) -> AIAnalysisEnvelope:
        schema_hint = json.dumps(AIAnalysisEnvelope.model_json_schema())
        user_prompt = (
            f"JSON_SCHEMA:\n{schema_hint}\n\n"
            f"ORIGINAL_CLIENT_REQUEST:\n\"\"\"\n{raw_request_text}\n\"\"\""
        )
        raw_output = self._call_provider_json(ANALYSIS_SYSTEM_PROMPT, user_prompt, AIAnalysisEnvelope)
        parsed_dict = self._parse_json_payload(raw_output)
        try:
            envelope = AIAnalysisEnvelope.model_validate(parsed_dict)
        except ValidationError as exc:
            raise AIServiceError("AI response failed schema validation.") from exc

        return self._enforce_no_guess_grounding(envelope, raw_request_text)

    def analyze_scope_creep(self, baseline_text: str, new_request_text: str) -> AIScopeEnvelope:
        schema_hint = json.dumps(AIScopeEnvelope.model_json_schema())
        user_prompt = (
            f"JSON_SCHEMA:\n{schema_hint}\n\n"
            f"APPROVED_BASELINE_SCOPE:\n\"\"\"\n{baseline_text}\n\"\"\"\n\n"
            f"NEW_CLIENT_REQUEST:\n\"\"\"\n{new_request_text}\n\"\"\""
        )
        raw_output = self._call_provider_json(SCOPE_SYSTEM_PROMPT, user_prompt, AIScopeEnvelope)
        parsed_dict = self._parse_json_payload(raw_output)
        try:
            return AIScopeEnvelope.model_validate(parsed_dict)
        except ValidationError as exc:
            raise AIServiceError("AI scope analysis response failed schema validation.") from exc


def get_ai_service() -> AIService:
    return AIService(get_settings())


def map_ai_error_to_http(exc: AIServiceError) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"AI Analysis Service Error: {str(exc)}",
    )
