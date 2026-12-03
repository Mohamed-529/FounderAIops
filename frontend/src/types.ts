export type MissionStatus =
  | "CREATED"
  | "RUNNING_DISCOVERY"
  | "AWAITING_FOUNDER_DECISION"
  | "RUNNING_EXECUTION"
  | "COMPLETED"
  | "FAILED";

export type QualificationStatus = "QUALIFIED" | "DISQUALIFIED" | "INSUFFICIENT_EVIDENCE";

export type PriorityTier = "P1_IMMEDIATE" | "P2_SECONDARY" | "P3_MONITOR" | "DO_NOT_PURSUE";

export type OfferCategory =
  | "BOOKING_AUTOMATION"
  | "WEBSITE_OR_DIGITAL_UPGRADE"
  | "NON_SOFTWARE_B2B_OR_OPS";

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  storage_backend: string;
  storage_status?: "connected" | "degraded";
  providers: {
    gemini_configured: boolean;
    tavily_configured: boolean;
    mongodb_configured: boolean;
  };
  budget: {
    max_target_businesses: number;
    max_total_page_fetches: number;
    max_pages_per_domain: number;
  };
}

export interface MissionSummary {
  mission_id: string;
  status: MissionStatus;
  founder_input: string;
  created_at: string;
  updated_at: string;
  leads_count: number;
  drafts_count: number;
}

export interface MissionSpec {
  product_offer: string;
  offer_category?: OfferCategory;
  target_business_type: string;
  geography: string;
  target_count: number;
  ideal_signals: string[];
  disqualification_signals: string[];
  target_subpages?: string[];
  extra_directory_domains?: string[];
  outreach_goal: string;
}

export interface ResearchPlan {
  search_queries: string[];
  subpage_paths_to_check: string[];
  max_businesses: number;
  max_total_fetches: number;
  max_pages_per_domain: number;
  rationale: string;
}

export interface SearchCandidate {
  title: string;
  url: string;
  normalized_url: string;
  domain: string;
  snippet: string;
  query: string;
  provider: string;
  classification: string;
  classification_reason: string;
}

export interface TechnicalSignals {
  whatsapp_links: string[];
  has_whatsapp_widget: boolean;
  booking_iframes: string[];
  booking_engine_links: string[];
  booking_forms_detected: boolean;
  booking_form_actions: string[];
  has_online_booking: boolean;
  has_contact_or_inquiry_form?: boolean;
  has_ecommerce_or_portal?: boolean;
  tel_links: string[];
  mailto_links: string[];
  phone_only_booking_signal: boolean;
  high_signal_subpages: string[];
  js_shell_suspected: boolean;
  deterministic_facts: string[];
}

export interface VerifiedObservation {
  claim: string;
  source_url: string;
  evidence_quote: string;
  source_type: string;
  verified_by: string;
  published_at?: string | null;
}

export interface InvalidEvidence {
  claim: string;
  source_url: string;
  evidence_quote: string;
  rejection_reason: string;
}

export interface LeadEvaluation {
  lead_id: string;
  business_name: string;
  domain: string;
  primary_url: string;
  pages_inspected: string[];
  technical_signals: TechnicalSignals;
  verified_observations: VerifiedObservation[];
  invalid_evidence: InvalidEvidence[];
  potential_opportunities: string[];
  unknowns: string[];
  disqualification_reasons: string[];
  qualification_status: QualificationStatus;
  evidence_confidence: string;
  signal_strength: string;
  opportunity_fit: string;
  priority_tier: PriorityTier;
  rationale: string;
}

export interface TradeOffOption {
  option_id: string;
  label: string;
  positioning_angle: string;
  target_segment: string;
  supporting_run_patterns: string[];
  trade_off_risks: string[];
  is_hypothesis: boolean;
}

export interface StrategicCheckpoint {
  summary: string;
  observed_run_patterns: string[];
  strategic_tensions: string[];
  options: TradeOffOption[];
  recommended_option_id: string;
}

export interface FounderDecision {
  selected_option_id: string;
  custom_strategy_override?: string | null;
  included_lead_ids?: string[] | null;
  excluded_lead_ids: string[];
  founder_notes: string;
  decided_at: string;
}

export interface OutreachDraft {
  lead_id: string;
  business_name: string;
  domain: string;
  channel: string;
  subject: string;
  body: string;
  strategy_applied: string;
  cited_urls: string[];
  cited_facts: string[];
  provenance_verified: boolean;
  draft_only: boolean;
}

export interface TokenUsage {
  prompt_tokens: number;
  candidates_tokens: number;
  total_tokens: number;
  measured: boolean;
}

export interface StageTelemetry {
  stage_name: string;
  started_at: string;
  completed_at: string;
  latency_ms: number;
  status: string;
  details: Record<string, unknown>;
  token_usage?: TokenUsage | null;
}

export interface AccuracyContractCheck {
  no_fake_entities: boolean;
  no_unverified_claims: boolean;
  no_false_disqualifications: boolean;
  evidence_driven_tradeoff: boolean;
  usable_grounded_outreach: boolean;
  notes: string[];
}

export interface AuditReport {
  generated_at: string;
  total_search_candidates: number;
  rejected_non_business_candidates: number;
  total_pages_fetched: number;
  total_domains_inspected: number;
  qualified_count: number;
  disqualified_count: number;
  insufficient_evidence_count: number;
  total_verified_observations: number;
  total_invalid_evidence_flagged: number;
  outreach_drafts_generated: number;
  total_latency_ms: number;
  measured_token_usage: TokenUsage;
  accuracy_contract: AccuracyContractCheck;
  warnings: string[];
}

export interface MissionRun {
  mission_id: string;
  created_at: string;
  updated_at: string;
  status: MissionStatus;
  founder_input: string;
  max_businesses: number;
  max_page_fetches: number;
  mission_spec?: MissionSpec | null;
  research_plan?: ResearchPlan | null;
  search_candidates: SearchCandidate[];
  rejected_candidates: SearchCandidate[];
  leads: LeadEvaluation[];
  checkpoint?: StrategicCheckpoint | null;
  founder_decision?: FounderDecision | null;
  outreach_drafts: OutreachDraft[];
  telemetry: StageTelemetry[];
  audit_report?: AuditReport | null;
  warnings: string[];
  error_message?: string | null;
}

export interface LiveProbeResponse {
  mode: string;
  queries: string[];
  real_candidates_count: number;
  rejected_non_business_candidates: SearchCandidate[];
  pages_fetched: number;
  observed_patterns: string[];
  leads: LeadEvaluation[];
  warnings: string[];
}
