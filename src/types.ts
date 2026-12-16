export type ScreenView =
  | 'overview'
  | 'decisions'
  | 'experiments'
  | 'monitor'
  | 'interview';

export type DecisionStatus =
  | 'REVALIDATION'
  | 'PAUSED'
  | 'NEEDS REVIEW'
  | 'APPROVED'
  | 'DEFERRED'
  | 'REJECTED'
  | 'OVERRIDDEN';

export type CriterionStatus = 'PASS' | 'FAIL' | 'UNKNOWN' | 'REVIEW';

export interface AcceptanceCriterion {
  id: string;
  label: string;
  currentCount: number;
  requiredCount: number;
  status: CriterionStatus;
  causalSummary: string;
}

export interface Assumption {
  id: string;
  title: string;
  status: 'AT RISK' | 'VALID' | 'OPEN';
  detail: string;
}

export type EvidenceStatus = 'WITHDRAWN' | 'VERIFIED' | 'DISPUTED';

export interface EvidenceItem {
  id: string;
  title: string;
  status: EvidenceStatus;
  timestamp: string;
  quote: string;
  source: string;
  affects: string;
  accepted: boolean;
  challengeNote?: string;
  versionHash?: string;
}

export interface JudgmentRecord {
  action: string;
  reason?: string;
  timestamp: string;
  actor: string;
}

export interface Decision {
  id: string;
  shortTitle: string;
  fullTitle: string;
  subtitle: string;
  status: DecisionStatus;
  budget: number;
  timeline: string;
  lastUpdated: string;
  commitment: string;
  dependentOn?: string;
  nextActionLabel: string;
  nextActionTarget: 'decisions' | 'monitor';
  acceptanceCriteria: AcceptanceCriterion[];
  assumptions: Assumption[];
  missingInfo?: {
    summary: string;
    linkedExperimentId?: string;
  };
  evidence: EvidenceItem[];
  consequencesSummary: string;
  judgmentRecord?: JudgmentRecord;
  versionHash?: string;
}

export type ExperimentStatus =
  | 'AWAITING APPROVAL'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'DRAFT';

export interface ExecutionChannel {
  label: string;
  status: 'SUPPORTED' | 'NOT CONNECTED' | 'UNAVAILABLE';
}

export interface Experiment {
  id: string;
  title: string;
  status: ExperimentStatus;
  subtitle: string;
  linkedDecisionId: string;
  linkedCriterionId: string;
  description: string;
  method: string;
  budgetCap: string;
  duration: string;
  responsesCurrent: number;
  responsesTarget: number;
  successCriteria: string;
  channels: ExecutionChannel[];
  shareUrl: string;
  approvedBy?: string;
  activeToken?: string;
}

export interface EvidenceAlert {
  id: string;
  severity: 'critical' | 'success' | 'warning';
  title: string;
  meta: string;
  timeAgo: string;
}

export interface AgentActivityItem {
  id: string;
  title: string;
  meta: string;
  timestamp: string;
}

export interface NewDecisionInput {
  action: string;
  budget: string;
  timeline: string;
  expectedOutcome: string;
}

export interface ExtractedDecisionDraft {
  shortTitle: string;
  commitmentSummary: string;
  acceptanceCriteria: Array<{
    statement: string;
    requiredThreshold: number;
    unitLabel: string;
  }>;
  assumptions: Array<{
    title: string;
    rationale: string;
  }>;
  missingInfoPrompt: string;
}
