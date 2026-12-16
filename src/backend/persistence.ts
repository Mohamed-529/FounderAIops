import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { MongoClient } from 'mongodb';

function resolveDefaultStoreFile(): string {
  if (process.env.FOUNDEROPS_STORE_PATH) {
    return path.resolve(process.env.FOUNDEROPS_STORE_PATH);
  }
  return path.resolve(process.cwd(), '.founderops_store.json');
}

export interface StoredWorkspace {
  workspaceId: string;
  workspaceName: string;
  founderName: string;
  isDemoScenario?: boolean;
}

export interface StoredDecision {
  id: string;
  workspaceId: string;
  shortTitle: string;
  fullTitle: string;
  subtitle: string;
  status: 'REVALIDATION' | 'PAUSED' | 'NEEDS REVIEW' | 'APPROVED' | 'DEFERRED' | 'REJECTED' | 'OVERRIDDEN';
  budget: number;
  timeline: string;
  lastUpdated: string;
  commitment: string;
  dependentOn?: string;
  nextActionLabel: string;
  nextActionTarget: 'decisions' | 'monitor';
  acceptanceCriteria: Array<{
    id: string;
    label: string;
    currentCount: number;
    requiredCount: number;
    status: 'PASS' | 'FAIL' | 'UNKNOWN' | 'REVIEW';
    causalSummary: string;
  }>;
  assumptions: Array<{
    id: string;
    title: string;
    status: 'AT RISK' | 'VALID' | 'OPEN';
    detail: string;
  }>;
  missingInfo?: {
    summary: string;
    linkedExperimentId?: string;
  };
  evidence: Array<{
    id: string;
    title: string;
    status: 'WITHDRAWN' | 'VERIFIED' | 'DISPUTED';
    timestamp: string;
    expiresAt?: string;
    quote: string;
    source: string;
    affects: string;
    accepted: boolean;
    challengeNote?: string;
    versionHash: string;
  }>;
  consequencesSummary: string;
  judgmentRecord?: {
    reviewedHash?: string;
    judgmentId?: string;
    action: string;
    reason?: string;
    timestamp: string;
    actor: string;
  };
}

export interface StoredExperiment {
  id: string;
  workspaceId: string;
  title: string;
  status: 'AWAITING APPROVAL' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'DRAFT';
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
  channels: Array<{ label: string; status: 'SUPPORTED' | 'NOT CONNECTED' | 'UNAVAILABLE' }>;
  shareUrl: string;
  approvedBy?: string;
  activeToken?: string;
}

export interface StoredInterviewSession {
  token: string;
  experimentId: string;
  workspaceId: string;
  createdAt: string;
  expiresAt: string;
  consentGiven: boolean;
  status: 'PENDING' | 'COMPLETED' | 'ABANDONED' | 'WITHDRAWN';
  participantId: string;
  countedInExperiment: boolean;
  countedAsVerifiedEvidence: boolean;
  linkedEvidenceId?: string;
  responses: Array<{
    question: string;
    answer: string;
    timestamp: string;
  }>;
}

export interface StoredAuditEvent {
  id: string;
  workspaceId: string;
  action: string;
  meta: string;
  timestamp: string;
  actor: string;
  idempotencyKey?: string;
  responseSnapshot?: Record<string, any>;
}

export interface StoredJob {
  id: string;
  workspaceId: string;
  jobType: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  attempts: number;
  maxAttempts: number;
  idempotencyKey?: string;
  leaseExpiresAt?: string;
  payload: Record<string, any>;
  result?: Record<string, any>;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredGraphSnapshot {
  decisions?: StoredDecision[]; // Legacy summaries have no replayable payload.
  stateHash?: string;
  decisionVersions?: Record<string, string>;
  id: string;
  workspaceId: string;
  version: string;
  timestamp: string;
  description: string;
  hash: string;
  affectedDecisions: string[];
  unaffectedDecisions: string[];
}

export interface AppDatabase {
  workspaces: StoredWorkspace[];
  decisions: StoredDecision[];
  experiments: StoredExperiment[];
  interviewSessions: Record<string, StoredInterviewSession>;
  auditEvents: StoredAuditEvent[];
  jobs: StoredJob[];
  approvalSnapshots: Array<{
    id: string;
    workspaceId: string;
    decisionId: string;
    snapshotHash: string;
    actor: string;
    timestamp: string;
  }>;
  graphSnapshots: StoredGraphSnapshot[];
}

export interface StorageStatus {
  storageEngine: 'mongodb' | 'json-file';
  mongoConfigured: boolean;
  mongoConnected: boolean;
  mongoError: string | null;
  storePath: string;
  mongoIndexesVerified?: boolean;
  mongoLoadedFromAtlas?: boolean;
  mongoLastPersistedAt?: string | null;
  mongoWriteErrors?: number;
}

export function computeDecisionVersionHash(dec: StoredDecision): string {
  const canonical = JSON.stringify(dec);
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

function freezeHistory(value: unknown): void {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return;
  Object.freeze(value);
  for (const child of Object.values(value)) freezeHistory(child);
}

function digest(value: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export function verifySnapshot(snapshot: StoredGraphSnapshot): boolean {
  const { hash, ...payload } = snapshot;
  return !!snapshot.decisions && hash === digest(payload) && snapshot.stateHash === digest(snapshot.decisions);
}

// Capture the entire tenant graph once per changed transaction, including cascade effects.
export function captureGraphs(db: AppDatabase): AppDatabase {
  for (const { workspaceId } of db.workspaces) {
    const decisions = db.decisions.filter(d => d.workspaceId === workspaceId);
    const prior = db.graphSnapshots.find(s => s.workspaceId === workspaceId && s.decisions);
    const stateHash = digest(decisions);
    if (prior?.stateHash === stateHash || (!prior && !decisions.length)) continue;
    const affected = decisions.filter(d => ['REVALIDATION', 'PAUSED'].includes(d.status));
    const payload = {
      id: crypto.randomUUID(), workspaceId, version: 'rev-' + (db.graphSnapshots.filter(s => s.workspaceId === workspaceId).length + 1),
      timestamp: new Date().toISOString(),
      description: prior ? db.auditEvents.find(a => a.workspaceId === workspaceId)?.meta || 'Decision update' : 'Initial recorded state',
      decisions: JSON.parse(JSON.stringify(decisions)) as StoredDecision[], stateHash,
      decisionVersions: Object.fromEntries(decisions.map(d => [d.id, computeDecisionVersionHash(d)])),
      affectedDecisions: affected.map(d => d.id),
      unaffectedDecisions: decisions.filter(d => !affected.includes(d)).map(d => d.id),
    };
    const snapshot = { ...payload, hash: digest(payload) };
    freezeHistory(snapshot);
    db.graphSnapshots.unshift(snapshot);
  }
  return db;
}

export function createDefaultDb(): AppDatabase {
  const now = new Date();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  return captureGraphs({
    workspaces: [
      {
        workspaceId: 'ws-dental-demo-01',
        workspaceName: 'DentalOps · Illustrative Scenario',
        founderName: 'Aarav Mehta',
        isDemoScenario: true,
      },
      {
        workspaceId: 'ws-medtech-isolated-02',
        workspaceName: 'MedTech Diagnostics · Isolated Tenant',
        founderName: 'Priya Krishnan',
        isDemoScenario: false,
      },
    ],
    decisions: [
      {
        id: 'DEC-01',
        workspaceId: 'ws-dental-demo-01',
        shortTitle: 'Dental appointment automation SaaS',
        fullTitle: 'Launch appointment automation SaaS for independent dental clinics',
        subtitle: '60-day launch',
        status: 'REVALIDATION',
        budget: 200000,
        timeline: '60 days',
        lastUpdated: '2026-12-16 05:42 IST',
        commitment:
          'Commit ₹2,00,000 over 60 days to build and launch an automated WhatsApp and SMS appointment reminder SaaS targeting independent dental clinics (1–4 chairs).',
        nextActionLabel: 'Review regression',
        nextActionTarget: 'decisions',
        acceptanceCriteria: [
          {
            id: 'AC-01',
            label: 'At least 4 independent customers report recurring appointment coordination pain',
            currentCount: 4,
            requiredCount: 4,
            status: 'PASS',
            causalSummary: 'AC-01: 4/4 clinic interviews confirm recurring appointment pain (EV-01..EV-04).',
          },
          {
            id: 'AC-02',
            label: 'At least 3 customers report a time-consuming manual workaround',
            currentCount: 3,
            requiredCount: 3,
            status: 'PASS',
            causalSummary: 'AC-02: 3/3 clinics report 60-90 min daily manual WhatsApp reminders (EV-02, EV-04, EV-05).',
          },
          {
            id: 'AC-03',
            label: 'At least 3 customers describe measurable operational consequences',
            currentCount: 3,
            requiredCount: 3,
            status: 'PASS',
            causalSummary: 'AC-03: 3/3 clinics report 3-5 weekly no-shows costing chair time (EV-03, EV-04, EV-06).',
          },
          {
            id: 'AC-04',
            label: 'At least 3 customers provide genuine pilot commitments',
            currentCount: 2,
            requiredCount: 3,
            status: 'FAIL',
            causalSummary: 'AC-04 FAILED: DentCare Clinic (EV-07) withdrew pilot commitment. 2 of 3 required pilots remain.',
          },
        ],
        assumptions: [
          {
            id: 'ASM-04',
            title: 'ASM-04: Independent clinics will commit to a 14-day pilot before full build',
            status: 'AT RISK',
            detail: 'Depends on AC-04 (3 genuine pilot commitments). Impacted by EV-07 withdrawal; blocks DEC-02 onboarding hire.',
          },
          {
            id: 'ASM-01',
            title: 'ASM-01: Receptionists spend >60 min/day on manual patient reminder outreach',
            status: 'VALID',
            detail: 'Supported by EV-02, EV-04, and EV-05 verified clinic interviews across 1–4 chair practices.',
          },
        ],
        missingInfo: {
          summary: '1 additional verified pilot commitment required to restore AC-04.',
          linkedExperimentId: 'EXP-05',
        },
        evidence: [
          {
            id: 'EV-07',
            title: 'DentCare Clinic (EV-07)',
            status: 'WITHDRAWN',
            timestamp: '2026-12-16 05:38 IST',
            quote: '"We are pausing new software pilots until Q2 because our front-desk manager is leaving next month."',
            source: 'Direct clinic email reply · Affects AC-04',
            affects: 'AC-04',
            accepted: false,
            versionHash: crypto.createHash('sha256').update('EV-07-WITHDRAWN').digest('hex'),
          },
          {
            id: 'EV-04',
            title: 'SmileCare Dental Clinic (EV-04)',
            status: 'VERIFIED',
            timestamp: '2026-12-14 14:20 IST',
            quote:
              '"My receptionist spends 90 minutes every evening messaging patients on WhatsApp to confirm next-day root canal slots, and we still get 3–4 no-shows a week."',
            source: 'Customer Interview #04 · Confirms AC-01, AC-02, AC-03, AC-04',
            affects: 'AC-01, AC-02, AC-03, AC-04',
            accepted: true,
            versionHash: crypto.createHash('sha256').update('EV-04-VERIFIED').digest('hex'),
          },
        ],
        consequencesSummary:
          'Proceeding commits ₹2,00,000 in engineering spend while pilot commitment threshold AC-04 is failing (2/3). Dependent hiring decision DEC-02 (₹95,000) will remain blocked until revalidation completes.',
      },
      {
        id: 'DEC-02',
        workspaceId: 'ws-dental-demo-01',
        shortTitle: 'Clinic onboarding specialist hire',
        fullTitle: 'Hire part-time clinic onboarding specialist for pilot rollouts',
        subtitle: 'Dependent on DEC-01',
        status: 'PAUSED',
        budget: 95000,
        timeline: '90 days',
        lastUpdated: '2026-12-16 05:41 IST',
        dependentOn: 'DEC-01',
        commitment:
          'Allocate ₹95,000 over 90 days for a part-time onboarding specialist to configure WhatsApp templates and train dental clinic receptionists.',
        nextActionLabel: 'View dependency',
        nextActionTarget: 'monitor',
        acceptanceCriteria: [
          {
            id: 'AC-05',
            label: 'Parent product launch decision DEC-01 must be in valid APPROVED state',
            currentCount: 0,
            requiredCount: 1,
            status: 'FAIL',
            causalSummary: 'AC-05 BLOCKED: DEC-01 dropped to REVALIDATION after EV-07 withdrawal.',
          },
          {
            id: 'AC-05B',
            label: 'At least 2 clinics request guided onboarding during pilot setup',
            currentCount: 2,
            requiredCount: 2,
            status: 'PASS',
            causalSummary: 'AC-05B: SmileCare and Pearl Dental confirmed setup assistance preference.',
          },
          {
            id: 'AC-05C',
            label: 'Onboarding time per clinic exceeds 4 hours without tooling',
            currentCount: 0,
            requiredCount: 1,
            status: 'UNKNOWN',
            causalSummary: 'AC-05C UNKNOWN: Pending first live clinic setup timing.',
          },
        ],
        assumptions: [
          {
            id: 'ASM-05',
            title: 'ASM-05: Clinics require live hands-on template configuration',
            status: 'OPEN',
            detail: 'Requires validation once DEC-01 re-enters active pilot rollout.',
          },
        ],
        missingInfo: {
          summary: 'Automatically paused until DEC-01 passes AC-04 revalidation.',
          linkedExperimentId: 'EXP-05',
        },
        evidence: [
          {
            id: 'EV-08',
            title: 'Pearl Dental Associates (EV-08)',
            status: 'VERIFIED',
            timestamp: '2026-12-13 18:10 IST',
            quote:
              '"Our staff can use WhatsApp Web, but we would need someone to help set up the clinic calendar sync on day one."',
            source: 'Customer Interview #03 · Confirms AC-05B',
            affects: 'AC-05B',
            accepted: true,
            versionHash: crypto.createHash('sha256').update('EV-08-VERIFIED').digest('hex'),
          },
        ],
        consequencesSummary: 'Hiring an onboarding specialist before DEC-01 has 3 confirmed pilots risks ₹95,000 in idle contractor retainer.',
      },
      {
        id: 'DEC-03',
        workspaceId: 'ws-dental-demo-01',
        shortTitle: 'Annual clinic pricing tier (₹2,400/mo)',
        fullTitle: 'Annual clinic pricing tier (₹2,400/mo)',
        subtitle: 'Independent',
        status: 'NEEDS REVIEW',
        budget: 50000,
        timeline: '30 days',
        lastUpdated: '2026-12-15 19:05 IST',
        commitment: 'Commit ₹50,000 to build annual billing workflows, GST invoicing, and 2-months-free discount tier at ₹2,400/mo.',
        nextActionLabel: 'Review evidence',
        nextActionTarget: 'decisions',
        acceptanceCriteria: [
          {
            id: 'AC-06A',
            label: 'At least 4 clinics accept ₹2,400/mo pricing anchor without objection',
            currentCount: 4,
            requiredCount: 4,
            status: 'PASS',
            causalSummary: 'AC-06A: 4/5 surveyed clinics confirmed ₹2,400/mo fits software budget (EV-09).',
          },
          {
            id: 'AC-06B',
            label: 'Gross margin remains above 75% after WhatsApp Business API fees',
            currentCount: 1,
            requiredCount: 1,
            status: 'PASS',
            causalSummary: 'AC-06B: Unit economics model confirms 81% gross margin at 1,200 reminders/mo.',
          },
          {
            id: 'AC-06',
            label: 'At least 2 clinics express willingness to prepay annually',
            currentCount: 1,
            requiredCount: 2,
            status: 'REVIEW',
            causalSummary: 'AC-06 REVIEW: Only 1 of 5 clinics indicated willingness for annual prepay; 4 prefer monthly.',
          },
        ],
        assumptions: [
          {
            id: 'ASM-06',
            title: 'ASM-06: Independent clinics will prepay annually for a 16% discount',
            status: 'OPEN',
            detail: 'Linked to EXP-06 draft pricing check and EV-09 survey.',
          },
        ],
        missingInfo: {
          summary: 'Run EXP-06 pricing preference check before building annual GST invoicing.',
          linkedExperimentId: 'EXP-06',
        },
        evidence: [
          {
            id: 'EV-09',
            title: 'Pricing Benchmark Survey (EV-09)',
            status: 'VERIFIED',
            timestamp: '2026-12-15 16:40 IST',
            quote:
              '"₹2,400/month is reasonable if it saves 10+ no-shows, though we prefer monthly UPI autopay during the first quarter."',
            source: 'Structured survey (n=5 clinics) · Confirms AC-06A, flags AC-06',
            affects: 'AC-06A, AC-06',
            accepted: true,
            versionHash: crypto.createHash('sha256').update('EV-09-VERIFIED').digest('hex'),
          },
        ],
        consequencesSummary: 'Building annual prepay billing immediately risks ₹50,000 in billing integration effort.',
      },
      // Isolated second-tenant decision used to verify strict workspace isolation & IDOR resistance
      {
        id: 'DEC-MT-01',
        workspaceId: 'ws-medtech-isolated-02',
        shortTitle: 'Point-of-care diagnostics lab connector',
        fullTitle: 'Build HL7 lab connector for regional pathology labs',
        subtitle: '45-day pilot',
        status: 'NEEDS REVIEW',
        budget: 450000,
        timeline: '45 days',
        lastUpdated: '2026-12-15 11:00 IST',
        commitment: 'Commit ₹4,50,000 to integrate HL7 lab results with 5 diagnostic centers.',
        nextActionLabel: 'Review evidence',
        nextActionTarget: 'decisions',
        acceptanceCriteria: [
          {
            id: 'AC-MT-01',
            label: 'At least 3 lab directors sign sandbox data-sharing letters',
            currentCount: 1,
            requiredCount: 3,
            status: 'FAIL',
            causalSummary: 'AC-MT-01: 1/3 signed sandbox letters collected.',
          },
        ],
        assumptions: [
          {
            id: 'ASM-MT-01',
            title: 'ASM-MT-01: Regional pathology labs can export HL7 v2 feeds',
            status: 'OPEN',
            detail: 'Confidential second-tenant assumption.',
          },
        ],
        evidence: [],
        consequencesSummary: 'Private second-tenant decision.',
      },
    ],
    experiments: [
      {
        id: 'EXP-05',
        workspaceId: 'ws-dental-demo-01',
        title: 'Targeted pilot revalidation interviews',
        status: 'AWAITING APPROVAL',
        subtitle: 'Linked: DEC-01 · AC-04',
        linkedDecisionId: 'DEC-01',
        linkedCriterionId: 'AC-04',
        description: 'Addresses evidence gap on DEC-01 (Dental SaaS): Obtain 1 additional genuine pilot commitment after DentCare withdrawal.',
        method: 'AI-guided interview',
        budgetCap: '₹2,500',
        duration: '7 days',
        responsesCurrent: 0,
        responsesTarget: 3,
        successCriteria: 'Experiment passes when at least 1 independent dental clinic confirms willingness to run a 14-day appointment reminder pilot.',
        channels: [
          { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
          { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
          { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
        ],
        // Inactive until founder approves & launches EXP-05
        shareUrl: '',
      },
      {
        id: 'EXP-04',
        workspaceId: 'ws-dental-demo-01',
        title: 'Clinic receptionist audit',
        status: 'RUNNING',
        subtitle: '2/4 responses collected',
        linkedDecisionId: 'DEC-01',
        linkedCriterionId: 'AC-02',
        description: 'Time-and-motion evening reminder audit with dental clinic front-desk coordinators across Bengaluru & Pune.',
        method: 'Structured workflow log',
        budgetCap: '₹1,500',
        duration: '5 days',
        responsesCurrent: 2,
        responsesTarget: 4,
        successCriteria: 'Pass if 3+ receptionists log >45 minutes/day on manual confirmation calls and WhatsApp follow-ups.',
        channels: [
          { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
          { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
          { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
        ],
        shareUrl: '/i/receptionist-audit',
        approvedBy: 'Aarav Mehta',
        activeToken: 'receptionist-audit',
      },
      {
        id: 'EXP-03',
        workspaceId: 'ws-dental-demo-01',
        title: 'Dental clinic discovery #1',
        status: 'COMPLETED',
        subtitle: '6/6 verified · 3 pilots initially',
        linkedDecisionId: 'DEC-01',
        linkedCriterionId: 'AC-01',
        description: 'Initial qualitative discovery batch verifying appointment coordination pain and no-show rates across 6 clinics.',
        method: 'AI-guided interview',
        budgetCap: '₹3,000',
        duration: '10 days',
        responsesCurrent: 6,
        responsesTarget: 6,
        successCriteria: 'At least 4 clinics report recurring scheduling pain and 3 provide verbal or email pilot commitments.',
        channels: [
          { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
          { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
          { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
        ],
        shareUrl: '/i/dental-discovery-1',
        approvedBy: 'Aarav Mehta',
      },
      {
        id: 'EXP-02',
        workspaceId: 'ws-dental-demo-01',
        title: 'Cold LinkedIn outbound test',
        status: 'FAILED',
        subtitle: '0 responses in 10 days',
        linkedDecisionId: 'DEC-01',
        linkedCriterionId: 'AC-04',
        description: 'Tested cold LinkedIn outreach to dental clinic owners for 15-minute workflow discovery calls.',
        method: 'Direct DM sequence',
        budgetCap: '₹1,000',
        duration: '10 days',
        responsesCurrent: 0,
        responsesTarget: 5,
        successCriteria: 'At least 3 clinics book a 15-minute discovery interview.',
        channels: [
          { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
          { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
          { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
        ],
        shareUrl: '/i/linkedin-outbound',
        approvedBy: 'Aarav Mehta',
      },
      {
        id: 'EXP-06',
        workspaceId: 'ws-dental-demo-01',
        title: 'Annual pricing check',
        status: 'DRAFT',
        subtitle: 'Linked: DEC-03',
        linkedDecisionId: 'DEC-03',
        linkedCriterionId: 'AC-06',
        description: 'Validate whether clinics will commit to annual prepay at ₹2,400/mo (2 months free) vs monthly UPI autopay.',
        method: 'AI-guided pricing interview',
        budgetCap: '₹1,200',
        duration: '5 days',
        responsesCurrent: 0,
        responsesTarget: 5,
        successCriteria: 'At least 2 of 5 clinics select the annual prepay option when presented alongside monthly billing.',
        channels: [
          { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
          { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
          { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
        ],
        shareUrl: '',
      },
    ],
    // Only approved RUNNING experiments have active public interview sessions
    interviewSessions: {
      'receptionist-audit': {
        token: 'receptionist-audit',
        experimentId: 'EXP-04',
        workspaceId: 'ws-dental-demo-01',
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + sevenDaysMs).toISOString(),
        consentGiven: false,
        status: 'PENDING',
        participantId: 'part-receptionist-audit',
        countedInExperiment: false,
        countedAsVerifiedEvidence: false,
        responses: [],
      },
    },
    auditEvents: [
      {
        id: 'AUD-03',
        workspaceId: 'ws-dental-demo-01',
        action: 'EXPERIMENT_PREPARED',
        meta: 'Prepared targeted revalidation experiment EXP-05 (awaiting founder approval)',
        timestamp: '2026-12-16T05:42:00.000Z',
        actor: 'Regression Engine',
      },
      {
        id: 'AUD-02',
        workspaceId: 'ws-dental-demo-01',
        action: 'REGRESSION_CASCADE_DETECTED',
        meta: 'DentCare Clinic (EV-07) withdrew -> AC-04 FAIL (2/3) -> DEC-01 REOPENED & DEC-02 PAUSED',
        timestamp: '2026-12-16T05:41:00.000Z',
        actor: 'Regression Engine',
      },
      {
        id: 'AUD-01',
        workspaceId: 'ws-dental-demo-01',
        action: 'SYSTEM_BOOT',
        meta: 'Initialized FounderOps workspace storage',
        timestamp: '2026-12-16T05:00:00.000Z',
        actor: 'System',
      },
    ],
    jobs: [],
    approvalSnapshots: [],
    graphSnapshots: [],
  });
}

class PersistentDatabase {
  private storeFile: string;
  private data: AppDatabase;
  private mongoClient: MongoClient | null = null;
  private mongoConnected = false;
  private mongoError: string | null = null;
  private mongoIndexesVerified = false;
  private mongoLoadedFromAtlas = false;
  private mongoLastPersistedAt: string | null = null;
  private mongoWriteErrors = 0;
  private mongoWriteQueue: Promise<void> = Promise.resolve();

  constructor(customPath?: string) {
    this.storeFile = customPath || resolveDefaultStoreFile();
    this.data = this.load();
  }

  public async initMongoStorage(): Promise<StorageStatus> {
    const uri = process.env.MONGODB_URI?.trim();
    if (!uri) {
      this.mongoConnected = false;
      this.mongoError = 'MONGODB_URI environment variable is not configured.';
      this.mongoIndexesVerified = false;
      return this.getStorageStatus();
    }

    try {
      const client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
      });
      await client.connect();
      const mongoDb = client.db('founderops');
      await mongoDb.command({ ping: 1 });
      this.mongoClient = client;
      this.mongoConnected = true;
      this.mongoError = null;

      // Ensure durable indexes for operational state and tenant-scoped audit history
      const col = mongoDb.collection<{ _id: string; state: AppDatabase; updatedAt: string }>('app_state');
      const auditCol = mongoDb.collection<{ workspaceId: string; timestamp: string; action: string }>('audit_events');
      await Promise.all([
        col.createIndex({ updatedAt: -1 }),
        auditCol.createIndex({ workspaceId: 1, timestamp: -1 }),
      ]);
      this.mongoIndexesVerified = true;

      // Load existing document from MongoDB Atlas if present, else seed atomically
      const existing = await col.findOne({ _id: 'primary' });
      if (existing?.state && Array.isArray(existing.state.decisions)) {
        this.data = this.normalizeLoaded(existing.state);
        this.mongoLoadedFromAtlas = true;
        this.mongoLastPersistedAt = existing.updatedAt || new Date().toISOString();
        if (process.env.NODE_ENV !== 'production') {
          this.saveLocalFile(this.data);
        }
      } else {
        const persistedAt = new Date().toISOString();
        await col.replaceOne(
          { _id: 'primary' },
          { state: this.data, updatedAt: persistedAt },
          { upsert: true }
        );
        this.mongoLoadedFromAtlas = false;
        this.mongoLastPersistedAt = persistedAt;
      }
    } catch (err: unknown) {
      this.mongoConnected = false;
      this.mongoIndexesVerified = false;
      this.mongoError = err instanceof Error ? err.message : 'MongoDB connection failed.';
      this.mongoClient = null;
    }

    return this.getStorageStatus();
  }

  public async flushMongo(): Promise<void> {
    await this.mongoWriteQueue;
  }

  public async pingMongo(): Promise<StorageStatus> {
    const uri = process.env.MONGODB_URI?.trim();
    if (!uri) {
      this.mongoConnected = false;
      this.mongoError = 'MONGODB_URI environment variable is not configured.';
      return this.getStorageStatus();
    }
    if (!this.mongoClient) {
      return this.getStorageStatus();
    }
    try {
      await Promise.race([
        this.mongoClient.db('founderops').command({ ping: 1 }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('MongoDB readiness ping timed out.')), 2500)
        ),
      ]);
      this.mongoConnected = true;
      this.mongoError = null;
    } catch (err: unknown) {
      this.mongoConnected = false;
      this.mongoError = err instanceof Error ? err.message : 'MongoDB ping failed.';
    }
    return this.getStorageStatus();
  }

  public async closeMongo(): Promise<void> {
    await this.flushMongo().catch(() => {});
    if (this.mongoClient) {
      await this.mongoClient.close().catch(() => {});
      this.mongoClient = null;
      this.mongoConnected = false;
    }
  }

  public getStorageStatus(): StorageStatus {
    const uri = process.env.MONGODB_URI?.trim();
    return {
      storageEngine: this.mongoConnected ? 'mongodb' : 'json-file',
      mongoConfigured: Boolean(uri),
      mongoConnected: this.mongoConnected,
      mongoError: this.mongoError,
      storePath: process.env.NODE_ENV === 'production' && this.mongoConnected ? 'mongodb://atlas/founderops.app_state' : this.storeFile,
      mongoIndexesVerified: this.mongoIndexesVerified,
      mongoLoadedFromAtlas: this.mongoLoadedFromAtlas,
      mongoLastPersistedAt: this.mongoLastPersistedAt,
      mongoWriteErrors: this.mongoWriteErrors,
    };
  }

  public useStoreFile(customPath: string): AppDatabase {
    this.storeFile = path.resolve(customPath);
    this.data = this.load();
    return this.data;
  }

  public getStoreFile(): string {
    return this.storeFile;
  }

  private normalizeLoaded(parsed: Partial<AppDatabase>): AppDatabase {
    const defaults = createDefaultDb();
    const workspaces =
      Array.isArray(parsed.workspaces) && parsed.workspaces.length > 0 ? parsed.workspaces : defaults.workspaces;
    // Guarantee isolated second tenant workspace exists for tenant isolation verification
    if (!workspaces.some((w) => w.workspaceId === 'ws-medtech-isolated-02')) {
      workspaces.push(defaults.workspaces[1]!);
    }
    parsed.graphSnapshots?.forEach(freezeHistory);
    // Old automatically promoted decisions require a fresh founder judgment.
    for (const d of parsed.decisions ?? []) {
      if (d.status === 'APPROVED' && !d.judgmentRecord?.reviewedHash) d.status = 'NEEDS REVIEW';
    }
    return captureGraphs({
      workspaces,
      decisions: Array.isArray(parsed.decisions) ? parsed.decisions : defaults.decisions,
      experiments: Array.isArray(parsed.experiments) ? parsed.experiments : defaults.experiments,
      interviewSessions:
        parsed.interviewSessions && typeof parsed.interviewSessions === 'object'
          ? parsed.interviewSessions
          : defaults.interviewSessions,
      auditEvents: Array.isArray(parsed.auditEvents) ? parsed.auditEvents : defaults.auditEvents,
      jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [],
      approvalSnapshots: Array.isArray(parsed.approvalSnapshots) ? parsed.approvalSnapshots : [],
      graphSnapshots: parsed.graphSnapshots ?? [],
    });
  }

  private load(): AppDatabase {
    try {
      if (fs.existsSync(this.storeFile)) {
        const raw = fs.readFileSync(this.storeFile, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.decisions)) {
          return this.normalizeLoaded(parsed);
        }
        throw new Error('Invalid workspace data');
      }
    } catch (error) {
      throw new Error('Cannot read saved workspace. Refusing to replace history.', { cause: error });
    }
    const fresh = createDefaultDb();
    this.saveLocalFile(fresh);
    return fresh;
  }

  private saveLocalFile(db: AppDatabase): void {
    try {
      const dir = path.dirname(this.storeFile);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmpFile = `${this.storeFile}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
      fs.renameSync(tmpFile, this.storeFile);
    } catch (err) {
      console.error('Failed to persist local database store:', err);
    }
  }

  public save(db: AppDatabase): void {
    // Never silently fall back to local JSON writes in production mode
    if (process.env.NODE_ENV !== 'production') {
      this.saveLocalFile(db);
    }
    if (this.mongoConnected && this.mongoClient) {
      const client = this.mongoClient;
      const snapshot = structuredClone(db);
      const persistedAt = new Date().toISOString();
      this.mongoWriteQueue = this.mongoWriteQueue.then(async () => {
        try {
          const col = client
            .db('founderops')
            .collection<{ _id: string; state: AppDatabase; updatedAt: string }>('app_state');
          await col.replaceOne(
            { _id: 'primary' },
            { state: snapshot, updatedAt: persistedAt },
            { upsert: true, ignoreUndefined: true }
          );
          this.mongoLastPersistedAt = persistedAt;
        } catch (err) {
          this.mongoWriteErrors += 1;
          console.error('Failed to write-through to MongoDB Atlas:', err);
        }
      });
    }
  }

  public getDb(): AppDatabase {
    return this.data;
  }

  public reload(): AppDatabase {
    this.data = this.load();
    return this.data;
  }

  public commit(mutator: (db: AppDatabase) => void): AppDatabase {
    mutator(this.data);
    captureGraphs(this.data);
    this.save(this.data);
    return this.data;
  }

  public reset(): AppDatabase {
    this.data = createDefaultDb();
    this.save(this.data);
    return this.data;
  }

  public resetWorkspace(workspaceId: string): AppDatabase {
    const fresh = createDefaultDb();
    return this.commit((db) => {
      db.decisions = [
        ...db.decisions.filter((d) => d.workspaceId !== workspaceId),
        ...fresh.decisions.filter((d) => d.workspaceId === workspaceId),
      ];
      db.experiments = [
        ...db.experiments.filter((e) => e.workspaceId !== workspaceId),
        ...fresh.experiments.filter((e) => e.workspaceId === workspaceId),
      ];
      for (const [tok, sess] of Object.entries(db.interviewSessions)) {
        if (sess.workspaceId === workspaceId) {
          delete db.interviewSessions[tok];
        }
      }
      for (const [tok, sess] of Object.entries(fresh.interviewSessions)) {
        if (sess.workspaceId === workspaceId) {
          db.interviewSessions[tok] = sess;
        }
      }
      db.auditEvents.unshift({
        id: crypto.randomUUID(), workspaceId, action: 'WORKSPACE_RESET',
        timestamp: new Date().toISOString(), actor: 'Demo founder', meta: 'Demo workspace reset, history retained',
      });
      db.jobs = db.jobs.filter(j => j.workspaceId !== workspaceId);
    });
  }

  // Durable Job Queue Operations with Idempotency, Leases, and Crash Recovery
  public enqueueJob(input: {
    workspaceId: string;
    jobType: string;
    payload: Record<string, any>;
    idempotencyKey?: string;
    maxAttempts?: number;
  }): { job: StoredJob; deduplicated: boolean } {
    if (input.idempotencyKey) {
      const existing = this.data.jobs.find(
        (j) => j.workspaceId === input.workspaceId && j.idempotencyKey === input.idempotencyKey
      );
      if (existing) {
        return { job: existing, deduplicated: true };
      }
    }

    const now = new Date().toISOString();
    const job: StoredJob = {
      id: `JOB-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      workspaceId: input.workspaceId,
      jobType: input.jobType,
      status: 'PENDING',
      attempts: 0,
      maxAttempts: input.maxAttempts ?? 3,
      idempotencyKey: input.idempotencyKey,
      payload: input.payload,
      createdAt: now,
      updatedAt: now,
    };

    this.commit((db) => {
      db.jobs.push(job);
    });
    return { job, deduplicated: false };
  }

  public claimNextJob(workspaceId: string, leaseMs = 30000, jobId?: string): StoredJob | null {
    const now = Date.now();
    let claimed: StoredJob | null = null;

    this.commit((db) => {
      const candidate = db.jobs.find(
        (j) => (!jobId || j.id === jobId) && j.workspaceId === workspaceId && j.status === 'PENDING' && j.attempts < j.maxAttempts
      );
      if (!candidate) return;
      candidate.status = 'RUNNING';
      candidate.attempts += 1;
      candidate.leaseExpiresAt = new Date(now + leaseMs).toISOString();
      candidate.updatedAt = new Date(now).toISOString();
      claimed = candidate;
    });

    return claimed;
  }

  public completeJob(jobId: string, result: Record<string, any>): StoredJob | null {
    let target: StoredJob | null = null;
    this.commit((db) => {
      const job = db.jobs.find((j) => j.id === jobId);
      if (!job) return;
      job.status = 'COMPLETED';
      job.result = result;
      job.leaseExpiresAt = undefined;
      job.error = undefined;
      job.updatedAt = new Date().toISOString();
      target = job;
    });
    return target;
  }

  public failJobWithRetry(jobId: string, errorMessage: string): StoredJob | null {
    let target: StoredJob | null = null;
    this.commit((db) => {
      const job = db.jobs.find((j) => j.id === jobId);
      if (!job) return;
      job.error = errorMessage;
      job.leaseExpiresAt = undefined;
      job.status = job.attempts >= job.maxAttempts ? 'FAILED' : 'PENDING';
      job.updatedAt = new Date().toISOString();
      target = job;
    });
    return target;
  }

  public recoverStaleRunningJobs(nowMs = Date.now()): number {
    let recovered = 0;
    this.commit((db) => {
      for (const job of db.jobs) {
        if (job.status === 'RUNNING') {
          const leaseExpired = !job.leaseExpiresAt || new Date(job.leaseExpiresAt).getTime() <= nowMs;
          if (leaseExpired) {
            job.status = job.attempts >= job.maxAttempts ? 'FAILED' : 'PENDING';
            job.leaseExpiresAt = undefined;
            job.error = 'Recovered from worker restart / expired lease';
            job.updatedAt = new Date(nowMs).toISOString();
            recovered += 1;
          }
        }
      }
    });
    return recovered;
  }
}

export const dbInstance = new PersistentDatabase();
