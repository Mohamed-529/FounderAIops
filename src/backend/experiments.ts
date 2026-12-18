import crypto from 'crypto';
import { type AppDatabase, dbInstance, type StoredDecision, type StoredInterviewSession } from './persistence.ts';
import { type ClassificationResult, classifyEvidenceText } from './classifier.ts';

export type InterviewSession = StoredInterviewSession;

export function matchesCriterionToken(affectsStr: string, criterionId: string): boolean {
  if (!affectsStr || !criterionId) return false;
  const tokens = affectsStr
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  return tokens.includes(criterionId);
}

export function textReferencesId(text: string, id: string): boolean {
  if (!text || !id) return false;
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^A-Za-z0-9_-])${escaped}(?=$|[^A-Za-z0-9_-])`).test(text);
}

export function nextNumericId(prefix: string, existingIds: string[], minStart = 10): string {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escaped}(\\d+)$`);
  let maxNum = minStart - 1;
  for (const raw of existingIds) {
    const m = raw.match(pattern);
    if (m?.[1]) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(2, '0')}`;
}

function isExpired(session: InterviewSession, now = Date.now()): boolean {
  return now > new Date(session.expiresAt).getTime();
}

export function isExperimentApprovedForExternalRun(
  db: AppDatabase,
  experimentId: string,
  workspaceId: string
): { allowed: boolean; reason?: string } {
  const exp = db.experiments.find((e) => e.id === experimentId && e.workspaceId === workspaceId);
  if (!exp) {
    return { allowed: false, reason: 'Linked experiment not found.' };
  }
  if (!exp.approvedBy || (exp.status !== 'RUNNING' && exp.status !== 'COMPLETED')) {
    return {
      allowed: false,
      reason: 'Experiment has not been approved and launched by a founder.',
    };
  }
  return { allowed: true };
}

export function escalateContradiction(db: AppDatabase, dec: StoredDecision, affects: string) {
  for (const ac of dec.acceptanceCriteria) {
    if (!matchesCriterionToken(affects, ac.id)) continue;
    ac.status = 'REVIEW';
    ac.causalSummary = 'Contradictory evidence requires founder review.';
    for (const asm of dec.assumptions) if (textReferencesId(asm.detail, ac.id)) asm.status = 'AT RISK';
    ensureRevalidationExperimentDraft(db, dec, ac.id);
  }
  dec.status = 'REVALIDATION';
  propagateDecisionCascade(db, dec);
}

export function propagateDecisionCascade(db: AppDatabase, rootDecision: StoredDecision): void {
  const rootValid = rootDecision.status === 'APPROVED' || rootDecision.status === 'OVERRIDDEN';
  const visited = new Set<string>([rootDecision.id]);
  const queue: Array<{ parentId: string; parentValid: boolean }> = [
    { parentId: rootDecision.id, parentValid: rootValid },
  ];

  while (queue.length > 0) {
    const { parentId, parentValid } = queue.shift()!;
    for (const child of db.decisions) {
      if (child.workspaceId !== rootDecision.workspaceId) continue;
      if (child.dependentOn !== parentId || visited.has(child.id)) continue;
      visited.add(child.id);

      const parentGate = child.acceptanceCriteria.find(
        (c) => c.id === 'AC-05' || c.label.includes(parentId)
      );
      if (parentGate) {
        parentGate.currentCount = parentValid ? parentGate.requiredCount : 0;
        parentGate.status = parentValid ? 'PASS' : 'FAIL';
        parentGate.causalSummary = parentValid
          ? `${parentGate.id} PASSED: Parent decision ${parentId} is valid.`
          : `${parentGate.id} BLOCKED: Parent decision ${parentId} requires revalidation.`;
      }

      if (!parentValid) {
        child.status = 'PAUSED';
      } else if (child.status === 'PAUSED') {
        child.status = 'NEEDS REVIEW';
      }

      const childValid = child.status === 'APPROVED' || child.status === 'OVERRIDDEN';
      queue.push({ parentId: child.id, parentValid: childValid });
    }
  }
}

export function ensureRevalidationExperimentDraft(
  db: AppDatabase,
  decision: StoredDecision,
  criterionId: string
): void {
  const existing = db.experiments.find(
    (e) =>
      e.workspaceId === decision.workspaceId &&
      e.linkedDecisionId === decision.id &&
      e.linkedCriterionId === criterionId &&
      (e.study || e.status === 'AWAITING APPROVAL' || e.status === 'RUNNING')
  );
  if (existing) return;

  const criterion = decision.acceptanceCriteria.find((c) => c.id === criterionId);
  if (!criterion) return;
  const gap = Math.max(1, criterion.requiredCount - criterion.currentCount);
  const newExpId = nextNumericId('EXP-', db.experiments.filter(e => e.workspaceId === decision.workspaceId).map((e) => e.id), 10);

  db.experiments.unshift({
    id: newExpId,
    workspaceId: decision.workspaceId,
    title: `Targeted revalidation for ${decision.id} (${criterionId})`,
    status: 'AWAITING APPROVAL',
    subtitle: `Linked: ${decision.id} · ${criterionId}`,
    linkedDecisionId: decision.id,
    linkedCriterionId: criterionId,
    description: `Autonomously generated to close ${gap} missing verified evidence item(s) for ${criterion.label}. Requires founder approval before external launch.`,
    method: 'AI-guided interview',
    budgetCap: '₹2,500',
    duration: '7 days',
    responsesCurrent: 0,
    responsesTarget: Math.max(gap, 2),
    successCriteria: `Passes when ${gap} additional verified customer confirmation(s) satisfy ${criterionId}.`,
    channels: [
      { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
      { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' },
      { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' },
    ],
    shareUrl: '',
  });
}

export function buildInterviewSession(
  experimentId: string,
  workspaceId: string,
  ttlMs = 7 * 24 * 60 * 60 * 1000
): InterviewSession {
  const token = `token-${crypto.randomBytes(12).toString('hex')}`;
  const now = Date.now();
  const session: InterviewSession = {
    token,
    experimentId,
    workspaceId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMs).toISOString(),
    consentGiven: false,
    status: 'PENDING',
    participantId: `part-${crypto.randomBytes(6).toString('hex')}`,
    countedInExperiment: false,
    countedAsVerifiedEvidence: false,
    responses: [],
  };

  return session;
}

export function createInterviewToken(experimentId: string, workspaceId: string, ttlMs?: number): string {
  const session = buildInterviewSession(experimentId, workspaceId, ttlMs);
  const token = session.token;
  dbInstance.commit((db) => {
    db.interviewSessions[token] = session;
  });
  return token;
}

export function getInterviewSession(token: string): InterviewSession | null {
  const db = dbInstance.getDb();
  if (!Object.hasOwn(db.interviewSessions, token)) return null;
  const session = db.interviewSessions[token];
  if (!session) return null;
  if (isExpired(session) && session.status === 'PENDING') {
    dbInstance.commit((d) => {
      const target = d.interviewSessions[token];
      if (target) target.status = 'ABANDONED';
    });
    return dbInstance.getDb().interviewSessions[token] || null;
  }
  return session;
}

export function getAuthorizedPublicSession(
  token: string
): { ok: true; session: InterviewSession } | { ok: false; statusCode: number; error: string } {
  const session = getInterviewSession(token);
  if (!session) {
    return { ok: false, statusCode: 404, error: 'Interview link is invalid, expired, or withdrawn.' };
  }
  if (isExpired(session)) {
    return { ok: false, statusCode: 410, error: 'Interview link has expired.' };
  }
  const approvalCheck = isExperimentApprovedForExternalRun(
    dbInstance.getDb(),
    session.experimentId,
    session.workspaceId
  );
  if (!approvalCheck.allowed) {
    return { ok: false, statusCode: 403, error: approvalCheck.reason || 'Experiment is not approved.' };
  }
  return { ok: true, session };
}

export function abandonInterviewSession(token: string): { success: boolean; error?: string } {
  const session = getInterviewSession(token);
  if (!session) {
    return { success: false, error: 'Interview token is invalid or expired.' };
  }
  if (session.status === 'COMPLETED' || session.status === 'WITHDRAWN') {
    return { success: false, error: 'Completed or withdrawn interview cannot be abandoned.' };
  }

  dbInstance.commit((db) => {
    const target = db.interviewSessions[token];
    if (target) {
      target.status = 'ABANDONED';
    }
    db.auditEvents.unshift({
      id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      workspaceId: session.workspaceId,
      action: 'PUBLIC_INTERVIEW_ABANDONED',
      meta: `Participant exited interview early for ${session.experimentId} (0 pilot commitments counted)`,
      timestamp: new Date().toISOString(),
      actor: session.participantId,
    });
  });
  return { success: true };
}

export function resumeInterviewSession(token: string): { success: boolean; session?: InterviewSession; error?: string } {
  const session = getInterviewSession(token);
  if (!session) {
    return { success: false, error: 'Interview token is invalid or expired.' };
  }
  if (isExpired(session)) {
    return { success: false, error: 'Interview token has expired and cannot be resumed.' };
  }
  if (session.status === 'COMPLETED' || session.status === 'WITHDRAWN') {
    return { success: false, error: 'Completed or withdrawn interview cannot be resumed.' };
  }
  if (session.status === 'ABANDONED') {
    dbInstance.commit((db) => {
      const target = db.interviewSessions[token];
      if (target) target.status = 'PENDING';
    });
  }
  return { success: true, session: dbInstance.getDb().interviewSessions[token] };
}

export function recordInterviewResponse(
  token: string,
  question: string,
  answer: string,
  consentGiven: boolean
): { success: boolean; session?: InterviewSession; error?: string; statusCode?: number } {
  const session = getInterviewSession(token);
  if (!session) {
    return { success: false, statusCode: 404, error: 'Interview token is invalid or expired.' };
  }
  if (isExpired(session)) {
    return { success: false, statusCode: 410, error: 'Interview link has expired.' };
  }
  const approvalCheck = isExperimentApprovedForExternalRun(
    dbInstance.getDb(),
    session.experimentId,
    session.workspaceId
  );
  if (!approvalCheck.allowed) {
    return { success: false, statusCode: 403, error: approvalCheck.reason };
  }
  if (session.status === 'COMPLETED' || session.status === 'WITHDRAWN') {
    return { success: false, statusCode: 400, error: 'Interview session is already completed or withdrawn.' };
  }
  if (!session.consentGiven && !consentGiven) {
    return { success: false, statusCode: 400, error: 'Consent is required before recording answers.' };
  }
  if (!answer || !answer.trim()) {
    return { success: false, statusCode: 400, error: 'Response text cannot be empty.' };
  }
  if (session.responses.length >= 10) {
    return {
      success: false,
      statusCode: 400,
      error: 'Maximum response limit (10) reached for this interview session.',
    };
  }

  dbInstance.commit((db) => {
    const target = db.interviewSessions[token];
    if (!target) return;
    if (target.status === 'ABANDONED') {
      target.status = 'PENDING';
    }
    target.consentGiven = consentGiven || target.consentGiven;
    target.responses.push({
      question,
      answer: answer.trim(),
      timestamp: new Date().toISOString(),
    });
  });

  return { success: true, session: dbInstance.getDb().interviewSessions[token] };
}

export function checkCompletion(token: string):
  | { success: true; session: InterviewSession }
  | { success: false; statusCode: number; error?: string } {
  const session = getInterviewSession(token);
  if (!session) {
    return { success: false, statusCode: 404, error: 'Interview token is invalid or expired.' };
  }
  if (isExpired(session)) {
    return { success: false, statusCode: 410, error: 'Interview link has expired.' };
  }
  const approvalCheck = isExperimentApprovedForExternalRun(
    dbInstance.getDb(),
    session.experimentId,
    session.workspaceId
  );
  if (!approvalCheck.allowed) {
    return { success: false, statusCode: 403, error: approvalCheck.reason };
  }
  if (session.status === 'COMPLETED') {
    return { success: false, statusCode: 400, error: 'Interview session has already been completed.' };
  }
  if (session.status === 'WITHDRAWN') {
    return { success: false, statusCode: 400, error: 'Withdrawn interview session cannot be completed.' };
  }
  if (!session.consentGiven) {
    return { success: false, statusCode: 400, error: 'Participant consent is mandatory before completion.' };
  }
  if (session.responses.length === 0) {
    return { success: false, statusCode: 400, error: 'At least one recorded response is required before completion.' };
  }

  return { success: true, session };
}

export function completeInterviewSession(
  token: string,
  participantLabel: string,
  precomputedClassification?: ClassificationResult
): {
  success: boolean;
  error?: string;
  evidenceId?: string;
  classification?: ClassificationResult;
  statusCode?: number;
} {
  const check = checkCompletion(token);
  if (!check.success) return check;
  const { session } = check;
  const fullAnswerText = session.responses.map((r) => r.answer).join(' ');
  const classification = precomputedClassification ?? classifyEvidenceText(fullAnswerText);

  if (classification.classification === 'MALICIOUS_INJECTION') {
    return { success: false, statusCode: 400, error: 'Submission rejected due to prompt injection violation.' };
  }

  const newEvidenceId = `EV-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;

  dbInstance.commit((db) => {
    const targetSession = db.interviewSessions[token];
    if (!targetSession) return;
    targetSession.status = 'COMPLETED';

    const exp = db.experiments.find(
      (e) => e.id === targetSession.experimentId && e.workspaceId === targetSession.workspaceId
    );
    if (!exp) return;

    exp.responsesCurrent = Math.min(exp.responsesCurrent + 1, exp.responsesTarget);
    targetSession.countedInExperiment = true;
    if (exp.responsesCurrent >= exp.responsesTarget) {
      exp.status = 'COMPLETED';
    }

    const dec = db.decisions.find(
      (d) => d.id === exp.linkedDecisionId && d.workspaceId === targetSession.workspaceId
    );
    if (!dec) return;

    const fullTs = new Date().toISOString();
    const isVerified = classification.classification === 'SUPPORTING';

    dec.evidence.unshift({
      id: newEvidenceId,
      title: `${participantLabel} (${newEvidenceId})`,
      status: isVerified ? 'VERIFIED' : 'DISPUTED',
      timestamp: fullTs,
      quote: `"${fullAnswerText.substring(0, 160)}${fullAnswerText.length > 160 ? '...' : ''}"`,
      source: `Public Interview Token ${token.substring(0, 8)} · ${classification.classification} · ${exp.linkedCriterionId}`,
      affects: exp.linkedCriterionId,
      accepted: isVerified,
      versionHash: crypto.createHash('sha256').update(fullAnswerText).digest('hex'),
    });

    targetSession.linkedEvidenceId = newEvidenceId;
    if (exp.study) targetSession.answerHash = dec.evidence[0].versionHash;
    targetSession.countedAsVerifiedEvidence = isVerified;

    const criterion = dec.acceptanceCriteria.find((ac) => ac.id === exp.linkedCriterionId);
    const researchCriterion = db.experiments.some(e => e.study && e.workspaceId === dec.workspaceId &&
      e.linkedDecisionId === dec.id && e.linkedCriterionId === exp.linkedCriterionId);
    if (criterion && isVerified && (!researchCriterion || exp.study)) {
      criterion.currentCount = criterion.currentCount + 1;
      if (criterion.currentCount >= criterion.requiredCount) {
        criterion.status = 'PASS';
        criterion.causalSummary = `${criterion.id} PASSED via verified public interview responses (${criterion.currentCount}/${criterion.requiredCount}).`;
      }
    }

    const allPass = dec.acceptanceCriteria.length > 0 && dec.acceptanceCriteria.every((c) => c.status === 'PASS');
    if (classification.classification === 'CONTRADICTORY') {
      escalateContradiction(db, dec, exp.linkedCriterionId);
    } else if (allPass) {
      dec.status = 'NEEDS REVIEW';
      for (const asm of dec.assumptions) {
        if (asm.status === 'AT RISK' || asm.status === 'OPEN') asm.status = 'VALID';
      }
      propagateDecisionCascade(db, dec);
    }

    db.auditEvents.unshift({
      id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      workspaceId: dec.workspaceId,
      action: 'PUBLIC_INTERVIEW_COMPLETED',
      meta: `Participant completed interview for ${exp.id} (${participantLabel}) [${classification.classification}]`,
      timestamp: new Date().toISOString(),
      actor: participantLabel,
    });
  });

  return { success: true, evidenceId: newEvidenceId, classification };
}

export function withdrawParticipantSession(token: string): { success: boolean; error?: string } {
  const session = getInterviewSession(token);
  if (!session) {
    return { success: false, error: 'Interview session is invalid or expired.' };
  }
  if (session.status === 'WITHDRAWN') {
    return { success: false, error: 'Interview session has already been withdrawn.' };
  }

  dbInstance.commit((db) => {
    const targetSession = db.interviewSessions[token];
    if (!targetSession) return;
    const wasCountedInExp = targetSession.countedInExperiment;
    const wasCountedAsVerified = targetSession.countedAsVerifiedEvidence;
    const linkedEvidenceId = targetSession.linkedEvidenceId;

    targetSession.status = 'WITHDRAWN';
    targetSession.countedInExperiment = false;
    targetSession.countedAsVerifiedEvidence = false;

    const exp = db.experiments.find(
      (e) => e.id === targetSession.experimentId && e.workspaceId === targetSession.workspaceId
    );
    if (!exp) return;

    const dec = db.decisions.find(
      (d) => d.id === exp.linkedDecisionId && d.workspaceId === targetSession.workspaceId
    );
    if (!dec) return;

    if (wasCountedInExp) {
      exp.responsesCurrent = Math.max(0, exp.responsesCurrent - 1);
      if (exp.status === 'COMPLETED' && exp.responsesCurrent < exp.responsesTarget) {
        exp.status = 'RUNNING';
      }
    }

    let wasLinkedEvCurrentlyActive = wasCountedAsVerified;
    if (linkedEvidenceId) {
      const ev = dec.evidence.find((e) => e.id === linkedEvidenceId);
      if (ev) {
        wasLinkedEvCurrentlyActive = ev.status === 'VERIFIED' && ev.accepted;
        ev.status = 'WITHDRAWN';
        ev.accepted = false;
      }
    }

    const criterion = dec.acceptanceCriteria.find((ac) => ac.id === exp.linkedCriterionId);
    const researchCriterion = db.experiments.some(e => e.study && e.workspaceId === dec.workspaceId &&
      e.linkedDecisionId === dec.id && e.linkedCriterionId === exp.linkedCriterionId);
    if (criterion && wasLinkedEvCurrentlyActive && (!researchCriterion || (exp.study && exp.activeToken === token))) {
      criterion.currentCount = Math.max(0, criterion.currentCount - 1);
      if (criterion.currentCount < criterion.requiredCount) {
        criterion.status = 'FAIL';
        dec.status = 'REVALIDATION';
        criterion.causalSummary = `${criterion.id} REOPENED: Participant withdrew interview session.`;
        for (const asm of dec.assumptions) {
          if (exp.study || textReferencesId(asm.detail, criterion.id)) asm.status = 'AT RISK';
        }
        propagateDecisionCascade(db, dec);
        ensureRevalidationExperimentDraft(db, dec, criterion.id);
      } else if (dec.status === 'APPROVED') {
        dec.status = 'NEEDS REVIEW';
        propagateDecisionCascade(db, dec);
      }
    }

    db.auditEvents.unshift({
      id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      workspaceId: dec.workspaceId,
      action: 'PARTICIPANT_WITHDRAWN',
      meta: `Participant withdrew session for ${exp.id}`,
      timestamp: new Date().toISOString(),
      actor: targetSession.participantId,
    });
  });

  return { success: true };
}
