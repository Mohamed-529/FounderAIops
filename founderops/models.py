"""Domain schemas for FounderOps AI — Signal-to-Decision Engine (Phase 1)."""
from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Optional
from uuid import uuid4

from pydantic import BaseModel, Field, field_validator


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class MissionStatus(str, Enum):
    CREATED = "CREATED"
    RUNNING_DISCOVERY = "RUNNING_DISCOVERY"
    AWAITING_FOUNDER_DECISION = "AWAITING_FOUNDER_DECISION"
    RUNNING_EXECUTION = "RUNNING_EXECUTION"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class DomainClassification(str, Enum):
    REAL_BUSINESS = "REAL_BUSINESS"
    AGGREGATOR_OR_DIRECTORY = "AGGREGATOR_OR_DIRECTORY"
    LISTICLE_OR_ARTICLE = "LISTICLE_OR_ARTICLE"
    SOCIAL_OR_GENERIC = "SOCIAL_OR_GENERIC"


class QualificationStatus(str, Enum):
    QUALIFIED = "QUALIFIED"
    DISQUALIFIED = "DISQUALIFIED"
    INSUFFICIENT_EVIDENCE = "INSUFFICIENT_EVIDENCE"


class PriorityTier(str, Enum):
    P1_IMMEDIATE = "P1_IMMEDIATE"
    P2_SECONDARY = "P2_SECONDARY"
    P3_MONITOR = "P3_MONITOR"
    DO_NOT_PURSUE = "DO_NOT_PURSUE"


class OfferCategory(str, Enum):
    BOOKING_AUTOMATION = "BOOKING_AUTOMATION"
    WEBSITE_OR_DIGITAL_UPGRADE = "WEBSITE_OR_DIGITAL_UPGRADE"
    NON_SOFTWARE_B2B_OR_OPS = "NON_SOFTWARE_B2B_OR_OPS"


# ---------------------------------------------------------------------------
# Stage 1 & Stage 2: Mission Spec & Research Plan
# ---------------------------------------------------------------------------

class MissionCreateRequest(BaseModel):
    founder_input: str = Field(
        ...,
        min_length=10,
        max_length=2000,
        description="Plain-language founder mission describing offer, target segment, and geography.",
    )
    max_businesses: int = Field(default=6, ge=1, le=8)
    max_page_fetches: int = Field(default=12, ge=2, le=15)

    @field_validator("founder_input", mode="before")
    @classmethod
    def _strip_founder_input(cls, v: Any) -> Any:
        return v.strip() if isinstance(v, str) else v


class MissionSpec(BaseModel):
    product_offer: str
    offer_category: OfferCategory = OfferCategory.BOOKING_AUTOMATION
    target_business_type: str
    geography: str
    target_count: int = Field(default=6, ge=1, le=8)
    ideal_signals: list[str] = Field(default_factory=list)
    disqualification_signals: list[str] = Field(default_factory=list)
    target_subpages: list[str] = Field(
        default_factory=lambda: ["/contact", "/about", "/services", "/careers"]
    )
    extra_directory_domains: list[str] = Field(default_factory=list)
    outreach_goal: str = "Start a respectful, evidence-grounded first conversation (draft-only)."


class ResearchPlan(BaseModel):
    search_queries: list[str] = Field(default_factory=list)
    subpage_paths_to_check: list[str] = Field(
        default_factory=lambda: ["/appointment", "/book", "/contact", "/careers"]
    )
    max_businesses: int = 6
    max_total_fetches: int = 12
    max_pages_per_domain: int = 2
    rationale: str = ""


# ---------------------------------------------------------------------------
# Stage 3: Discovery, Classification & Deterministic HTML Technical Signals
# ---------------------------------------------------------------------------

class SearchCandidate(BaseModel):
    title: str = ""
    url: str
    normalized_url: str
    domain: str
    snippet: str = ""
    query: str = ""
    provider: str = "unknown"
    classification: DomainClassification = DomainClassification.REAL_BUSINESS
    classification_reason: str = ""


class TechnicalSignals(BaseModel):
    """100% deterministic signals extracted directly from raw HTML before soup.get_text()."""

    whatsapp_links: list[str] = Field(default_factory=list)
    has_whatsapp_widget: bool = False
    booking_iframes: list[str] = Field(default_factory=list)
    booking_engine_links: list[str] = Field(default_factory=list)
    booking_forms_detected: bool = False
    booking_form_actions: list[str] = Field(default_factory=list)
    has_online_booking: bool = False
    has_contact_or_inquiry_form: bool = False
    has_ecommerce_or_portal: bool = False
    tel_links: list[str] = Field(default_factory=list)
    mailto_links: list[str] = Field(default_factory=list)
    phone_only_booking_signal: bool = False
    high_signal_subpages: list[str] = Field(default_factory=list)
    js_shell_suspected: bool = False
    deterministic_facts: list[str] = Field(default_factory=list)


class FetchedPage(BaseModel):
    url: str
    final_url: str
    domain: str
    page_role: str = "homepage"  # "homepage" | "subpage"
    title: str = ""
    text: str
    status_code: int = 200
    fetched_at: str = Field(default_factory=utc_now_iso)
    content_hash: str
    technical_signals: TechnicalSignals = Field(default_factory=TechnicalSignals)


# ---------------------------------------------------------------------------
# Stage 4: Epistemic Evidence Verification
# ---------------------------------------------------------------------------

class VerifiedObservation(BaseModel):
    claim: str
    source_url: str
    evidence_quote: str
    source_type: str = "PAGE_TEXT"  # "HTML_SIGNAL" | "PAGE_TEXT"
    verified_by: str = "VERBATIM_QUOTE_MATCH"  # "PYTHON_HTML_INSPECTOR" | "VERBATIM_QUOTE_MATCH"
    published_at: Optional[str] = None


class InvalidEvidence(BaseModel):
    claim: str
    source_url: str
    evidence_quote: str
    rejection_reason: str


# ---------------------------------------------------------------------------
# Stage 5: Adversarial Qualification & Counterfactual Strategic Checkpoint
# ---------------------------------------------------------------------------

class LeadEvaluation(BaseModel):
    lead_id: str = Field(default_factory=lambda: uuid4().hex[:10])
    business_name: str
    domain: str
    primary_url: str
    pages_inspected: list[str] = Field(default_factory=list)
    technical_signals: TechnicalSignals = Field(default_factory=TechnicalSignals)
    verified_observations: list[VerifiedObservation] = Field(default_factory=list)
    invalid_evidence: list[InvalidEvidence] = Field(default_factory=list)
    potential_opportunities: list[str] = Field(default_factory=list)
    unknowns: list[str] = Field(default_factory=list)
    disqualification_reasons: list[str] = Field(default_factory=list)
    qualification_status: QualificationStatus = QualificationStatus.INSUFFICIENT_EVIDENCE
    evidence_confidence: str = "UNCERTAIN"  # HIGH | MEDIUM | LOW | UNCERTAIN
    signal_strength: str = "NONE"  # STRONG | MODERATE | WEAK | NONE
    opportunity_fit: str = "PARTIAL_FIT"  # HIGH_FIT | PARTIAL_FIT | POOR_FIT
    priority_tier: PriorityTier = PriorityTier.P3_MONITOR
    rationale: str = ""


class TradeOffOption(BaseModel):
    option_id: str
    label: str
    positioning_angle: str
    target_segment: str
    supporting_run_patterns: list[str] = Field(default_factory=list)
    trade_off_risks: list[str] = Field(default_factory=list)
    is_hypothesis: bool = False


class StrategicCheckpoint(BaseModel):
    summary: str
    observed_run_patterns: list[str] = Field(default_factory=list)
    strategic_tensions: list[str] = Field(default_factory=list)
    options: list[TradeOffOption] = Field(default_factory=list)
    recommended_option_id: str = ""


class FounderDecisionRequest(BaseModel):
    selected_option_id: str = Field(
        ...,
        description="Option ID from checkpoint.options, or 'custom', or 'monitor_only'.",
    )
    custom_strategy_override: Optional[str] = None
    included_lead_ids: Optional[list[str]] = Field(
        default=None,
        description="Optional explicit allowlist of lead_ids to draft outreach for.",
    )
    excluded_lead_ids: list[str] = Field(default_factory=list)
    founder_notes: str = ""


class FounderDecision(FounderDecisionRequest):
    decided_at: str = Field(default_factory=utc_now_iso)


# ---------------------------------------------------------------------------
# Stage 6: Execution Agent (Draft-Only Outreach)
# ---------------------------------------------------------------------------

class OutreachDraft(BaseModel):
    lead_id: str
    business_name: str
    domain: str
    channel: str = "email"
    subject: str
    body: str
    strategy_applied: str
    cited_urls: list[str] = Field(default_factory=list)
    cited_facts: list[str] = Field(default_factory=list)
    provenance_verified: bool = False
    draft_only: bool = True


# ---------------------------------------------------------------------------
# Stage 7: Audit & Telemetry
# ---------------------------------------------------------------------------

class TokenUsage(BaseModel):
    prompt_tokens: int = 0
    candidates_tokens: int = 0
    total_tokens: int = 0
    measured: bool = True


class StageTelemetry(BaseModel):
    stage_name: str
    started_at: str
    completed_at: str
    latency_ms: int
    status: str  # "OK" | "PARTIAL" | "FAILED" | "SKIPPED"
    details: dict[str, Any] = Field(default_factory=dict)
    token_usage: Optional[TokenUsage] = None


class AccuracyContractCheck(BaseModel):
    no_fake_entities: bool
    no_unverified_claims: bool
    no_false_disqualifications: bool
    evidence_driven_tradeoff: bool
    usable_grounded_outreach: bool
    notes: list[str] = Field(default_factory=list)


class AuditReport(BaseModel):
    generated_at: str = Field(default_factory=utc_now_iso)
    total_search_candidates: int = 0
    rejected_non_business_candidates: int = 0
    total_pages_fetched: int = 0
    total_domains_inspected: int = 0
    qualified_count: int = 0
    disqualified_count: int = 0
    insufficient_evidence_count: int = 0
    total_verified_observations: int = 0
    total_invalid_evidence_flagged: int = 0
    outreach_drafts_generated: int = 0
    total_latency_ms: int = 0
    measured_token_usage: TokenUsage = Field(default_factory=lambda: TokenUsage(measured=False))
    accuracy_contract: AccuracyContractCheck
    warnings: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Root Persisted Entity: MissionRun
# ---------------------------------------------------------------------------

class MissionRun(BaseModel):
    mission_id: str = Field(default_factory=lambda: uuid4().hex[:12])
    created_at: str = Field(default_factory=utc_now_iso)
    updated_at: str = Field(default_factory=utc_now_iso)
    status: MissionStatus = MissionStatus.CREATED
    founder_input: str
    max_businesses: int = 6
    max_page_fetches: int = 12

    # Pipeline stage artifacts
    mission_spec: Optional[MissionSpec] = None
    research_plan: Optional[ResearchPlan] = None
    search_candidates: list[SearchCandidate] = Field(default_factory=list)
    rejected_candidates: list[SearchCandidate] = Field(default_factory=list)
    fetched_pages: list[FetchedPage] = Field(default_factory=list)
    leads: list[LeadEvaluation] = Field(default_factory=list)
    checkpoint: Optional[StrategicCheckpoint] = None
    founder_decision: Optional[FounderDecision] = None
    outreach_drafts: list[OutreachDraft] = Field(default_factory=list)
    telemetry: list[StageTelemetry] = Field(default_factory=list)
    audit_report: Optional[AuditReport] = None
    warnings: list[str] = Field(default_factory=list)
    error_message: Optional[str] = None
