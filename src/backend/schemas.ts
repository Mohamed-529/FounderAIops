import { z } from 'zod';

const safeIdRegex = /^[A-Za-z0-9_-]{2,48}$/;

export const AuthLoginSchema = z.object({
  email: z.string().trim().email('Valid workspace email is required.').max(160),
  passcode: z.string().min(4, 'Passcode must be at least 4 characters.').max(128),
});

export const ExtractDecisionSchema = z.object({
  action: z.string().trim().min(3, 'Proposed action is required.').max(2000),
  budget: z.string().trim().max(100).optional().default('₹2,00,000'),
  timeline: z.string().trim().max(100).optional().default('60 days'),
  expectedOutcome: z.string().trim().max(1000).optional().default(''),
});

// Strict schema validating Gemini JSON extraction output before returning to clients
export const ExtractedDecisionOutputSchema = z.object({
  shortTitle: z.string().trim().min(3).max(160),
  commitmentSummary: z.string().trim().min(5).max(1500),
  acceptanceCriteria: z
    .array(
      z.object({
        statement: z.string().trim().min(5).max(400),
        requiredThreshold: z.number().int().min(1).max(1000),
        unitLabel: z.string().trim().min(1).max(120),
      })
    )
    .min(1)
    .max(10),
  assumptions: z
    .array(
      z.object({
        title: z.string().trim().min(3).max(300),
        rationale: z.string().trim().min(5).max(600),
      })
    )
    .min(1)
    .max(10),
  missingInfoPrompt: z.string().trim().min(3).max(400),
});

export const CreateDecisionSchema = z.object({
  id: z.string().regex(safeIdRegex, 'Decision id must be alphanumeric/hyphen/underscore (2-48 chars).'),
  shortTitle: z.string().trim().min(3, 'shortTitle is required.').max(160),
  fullTitle: z.string().trim().min(3).max(300).optional(),
  subtitle: z.string().trim().max(160).optional(),
  status: z
    .enum(['REVALIDATION', 'PAUSED', 'NEEDS REVIEW', 'APPROVED', 'DEFERRED', 'REJECTED', 'OVERRIDDEN'])
    .optional()
    .default('NEEDS REVIEW'),
  budget: z.number().finite().min(0).max(1_000_000_000).optional().default(0),
  timeline: z.string().trim().max(100).optional().default('30 days'),
  lastUpdated: z.string().trim().max(80).optional(),
  commitment: z.string().trim().max(2000).optional().default(''),
  dependentOn: z.string().regex(safeIdRegex).optional(),
  nextActionLabel: z.string().trim().max(80).optional().default('Review evidence'),
  nextActionTarget: z.enum(['decisions', 'monitor']).optional().default('decisions'),
  acceptanceCriteria: z
    .array(
      z.object({
        id: z.string().regex(safeIdRegex),
        label: z.string().trim().min(3).max(400),
        currentCount: z.number().int().min(0).max(10000),
        requiredCount: z.number().int().min(1).max(10000),
        status: z.enum(['PASS', 'FAIL', 'UNKNOWN', 'REVIEW']),
        causalSummary: z.string().trim().max(500),
      })
    )
    .max(25)
    .optional()
    .default([]),
  assumptions: z
    .array(
      z.object({
        id: z.string().regex(safeIdRegex),
        title: z.string().trim().min(3).max(400),
        status: z.enum(['AT RISK', 'VALID', 'OPEN']),
        detail: z.string().trim().max(600),
      })
    )
    .max(25)
    .optional()
    .default([]),
  missingInfo: z
    .object({
      summary: z.string().trim().max(400),
      linkedExperimentId: z.string().regex(safeIdRegex).optional(),
    })
    .optional(),
  evidence: z
    .array(
      z.object({
        id: z.string().regex(safeIdRegex),
        title: z.string().trim().min(2).max(200),
        status: z.enum(['WITHDRAWN', 'VERIFIED', 'DISPUTED']),
        timestamp: z.string().trim().max(80),
        expiresAt: z.string().trim().max(80).optional(),
        quote: z.string().trim().min(2).max(2000),
        source: z.string().trim().max(300),
        affects: z.string().trim().max(200),
        accepted: z.boolean(),
        challengeNote: z.string().trim().max(1000).optional(),
        versionHash: z.string().trim().max(128).optional().default(''),
      })
    )
    .max(50)
    .optional()
    .default([]),
  consequencesSummary: z.string().trim().max(1000).optional().default(''),
});

export const ReclassifyEvidenceSchema = z.object({
  status: z.enum(['VERIFIED', 'WITHDRAWN', 'DISPUTED']),
  expectedVersionHash: z.string().trim().min(8).max(128).optional(),
});

export const ChallengeEvidenceSchema = z.object({
  note: z.string().trim().min(2, 'Challenge note is required.').max(1000),
  expectedVersionHash: z.string().trim().min(8).max(128).optional(),
});

export const AcceptEvidenceSchema = z.object({
  accepted: z.boolean().optional(),
  expectedVersionHash: z.string().trim().min(8).max(128).optional(),
});

export const FounderJudgmentSchema = z.object({
  actionType: z.enum(['approve', 'defer', 'revise', 'reject', 'override']),
  reason: z.string().trim().max(1000).optional(),
  revisedBudget: z.number().finite().min(0).max(1_000_000_000).optional(),
  revisedTimeline: z.string().trim().max(100).optional(),
  expectedVersionHash: z.string().trim().min(8).max(128).optional(),
});

export const VerifyEvidenceSchema = z.object({
  excerpt: z.string().trim().min(1, 'Exact excerpt is required for provenance verification.').max(4000),
  sourceContent: z.string().max(100_000).optional(),
  sourceUrl: z.string().trim().max(2048).optional(),
});

export const CreateExperimentSchema = z.object({
  linkedDecisionId: z.string().regex(safeIdRegex),
  linkedCriterionId: z.string().regex(safeIdRegex),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(1000),
  method: z.string().trim().min(2).max(120).optional().default('AI-guided interview'),
  budgetCap: z.string().trim().min(1).max(60).optional().default('₹2,500'),
  duration: z.string().trim().min(1).max(60).optional().default('7 days'),
  responsesTarget: z.number().int().min(1).max(100).optional().default(3),
  successCriteria: z.string().trim().min(5).max(600),
});

export const LaunchExperimentSchema = z.object({
  founderSignature: z.string().trim().min(2, 'Founder approval signature is required.').max(120),
  snapshotVersion: z.string().trim().min(2, 'Snapshot version is required.').max(128),
  expectedDecisionVersionHash: z.string().trim().min(8).max(128).optional(),
});

export const PublicInterviewResponseSchema = z.object({
  question: z.string().trim().max(600).optional().default('Workflow question'),
  answer: z.string().trim().min(1, 'A response is required.').max(3000),
  consentGiven: z.boolean().optional().default(false),
  step: z.number().int().min(1).max(10).optional(),
});

export const PublicInterviewCompleteSchema = z.object({
  clinicName: z.string().trim().min(2).max(160).optional(),
  participantName: z.string().trim().min(2).max(160).optional(),
  organizationName: z.string().trim().min(2).max(160).optional(),
});

export const IngestEvidenceSchema = z.object({
  id: z.string().regex(safeIdRegex).optional(),
  title: z.string().trim().min(2, 'Evidence title is required.').max(200),
  excerpt: z.string().trim().min(8, 'Exact excerpt must be at least 8 characters.').max(4000),
  sourceContent: z.string().min(8).max(100_000).optional(),
  sourceUrl: z.string().trim().max(2048).optional(),
  sourceLabel: z.string().trim().max(300).optional(),
  affects: z.string().trim().min(2, 'Affected criterion ID is required.').max(200),
  expiresAt: z.string().trim().max(80).optional(),
  useLiveAi: z.boolean().optional().default(true),
});

export const SimulateRegressionSchema = z.object({
  mutations: z
    .array(
      z.object({
        targetType: z.enum(['EVIDENCE', 'CRITERION', 'DECISION']),
        decisionId: z.string().regex(safeIdRegex).optional(),
        targetId: z.string().regex(safeIdRegex),
        simulatedStatus: z.string().trim().min(2).max(40),
        simulatedExpiresAt: z.string().trim().max(80).optional(),
      })
    )
    .min(1, 'At least one hypothetical mutation is required.')
    .max(20),
  nowIso: z.string().trim().max(80).optional(),
});

export const ResolveDisagreementSchema = z.object({
  resolution: z.enum(['CONFIRM_SUPPORTING', 'CONFIRM_CONTRADICTORY', 'KEEP_AMBIGUOUS']),
  reason: z.string().trim().min(5, 'Human adjudication rationale (min 5 chars) is required.').max(1000),
  expectedVersionHash: z.string().trim().min(8).max(128).optional(),
});

