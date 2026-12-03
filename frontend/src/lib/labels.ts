/**
 * Translates internal backend enums & stage identifiers into clean human founder language.
 * Raw enum/API identifiers remain strictly inside JudgeInspectorDrawer.tsx.
 */

export function formatMissionStatus(status: string): string {
  switch (status) {
    case "CREATED":
      return "Ready to Run";
    case "RUNNING_DISCOVERY":
      return "Researching Sites";
    case "AWAITING_FOUNDER_DECISION":
      return "Needs Your Decision";
    case "RUNNING_EXECUTION":
      return "Writing Drafts";
    case "COMPLETED":
      return "Ready to Review";
    case "FAILED":
      return "Needs Attention";
    default:
      return status.replaceAll("_", " ");
  }
}

export function formatQualificationStatus(status: string): string {
  switch (status) {
    case "QUALIFIED":
      return "Qualified";
    case "DISQUALIFIED":
      return "Already Automated";
    case "INSUFFICIENT_EVIDENCE":
      return "Needs Manual Check";
    default:
      return status.replaceAll("_", " ");
  }
}

export function formatPriorityTier(tier: string): string {
  switch (tier) {
    case "P1_IMMEDIATE":
      return "Top Priority";
    case "P2_SECONDARY":
      return "Strong Secondary";
    case "P3_MONITOR":
      return "Monitor Later";
    case "DO_NOT_PURSUE":
      return "Skip";
    default:
      return tier.replaceAll("_", " ");
  }
}

export function formatVerificationSource(verifiedBy: string): string {
  switch (verifiedBy) {
    case "PYTHON_HTML_INSPECTOR":
      return "Website Check";
    case "VERBATIM_QUOTE_MATCH":
      return "Exact Page Quote";
    default:
      return "Verified";
  }
}

export function formatClassification(cls: string): string {
  switch (cls) {
    case "AGGREGATOR_OR_DIRECTORY":
      return "Directory / Aggregator";
    case "LISTICLE_OR_ARTICLE":
      return "Blog / Listicle";
    case "SOCIAL_OR_GENERIC":
      return "Social / Platform";
    default:
      return "Filtered Site";
  }
}

export function formatStageName(stageKey: string): string {
  const map: Record<string, string> = {
    "1_goal_interpreter": "Understand Goal",
    "2_research_planner": "Plan Searches",
    "3_signal_discovery": "Scan Websites",
    "4_epistemic_evidence_verifier": "Verify Evidence",
    "5_qualification_and_tradeoff": "Rank & Trade-Offs",
    "6_execution_agent": "Write Drafts",
    "7_audit_and_telemetry": "Quality Audit",
  };
  return map[stageKey] || stageKey;
}

/** Replace raw backend enum tokens that may appear inside persisted run prose. */
export function humanizeProse(text: string): string {
  return text
    .replace(/\bP1_IMMEDIATE\b/g, "top-priority")
    .replace(/\bP2_SECONDARY\b/g, "secondary")
    .replace(/\bP3_MONITOR\b/g, "monitor-later")
    .replace(/\bDO_NOT_PURSUE\b/g, "skip")
    .replace(/\bINSUFFICIENT_EVIDENCE\b/g, "needs manual check")
    .replace(/\bDISQUALIFIED\b/g, "already automated")
    .replace(/\bQUALIFIED\b/g, "qualified")
    .replace(/\bAWAITING_FOUNDER_DECISION\b/g, "waiting for your decision");
}
