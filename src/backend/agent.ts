import { z } from 'zod';
import { dbInstance, type AppDatabase, type StoredJob } from './persistence.ts';
import { reserveAI } from './founders.ts';
import {
  plan,
  discoveryRequest,
  type Focus,
  research,
  analyze,
  propose,
  hash,
  objectiveSchema,
  ResearchError,
  researchTrace,
  type Plan,
  type Page,
  type Analysis,
  type Proposal,
} from './research.ts';

export const outreachSchema = z.strictObject({
  authorize: z.literal(true),
  version: z.string().length(64),
  token: z.string().min(12).max(512),
});
export type Study = Analysis & {
  context: Plan;
  proposal: Proposal;
  providers: string[];
  objective: string;
  jobId: string;
  drafts: { organization: string; body: string; source: string; channel?: string }[];
  launchVersion?: string;
  authorized?: { actor: string; at: string; version: string };
};
type Progress = {
  objective: string;
  stage: string;
  context?: Plan;
  providers?: string[];
  pages?: Page[];
  analysis?: Analysis;
  prior?: Analysis;
  firstNewPage?: number;
  expanded?: boolean;
  focus?: Focus;
  recovery?: boolean;
};
export function qualified(analysis: Analysis) {
  const competitors = analysis.facts.filter((f) => f.kind === 'competitor');
  const host = (url: string) => new URL(url).hostname.replace(/^www\./, '');
  const name = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return analysis.facts.filter((f) => {
    if (f.kind !== 'prospect' || f.stance === 'contradicts') return false;
    const buyer = host(f.url);
    return !competitors.some((other) => {
      const vendor = host(other.url);
      return (
        name(other.organization) === name(f.organization) ||
        buyer === vendor ||
        buyer.endsWith('.' + vendor) ||
        vendor.endsWith('.' + buyer)
      );
    });
  });
}

export function materialize(db: AppDatabase, job: StoredJob, study: Study) {
  const workspaceId = job.workspaceId;
  const suffix = hash(job.id).slice(0, 16);
  const id = 'RES-' + suffix,
    expId = 'EXP-' + suffix,
    criterion = 'AC-' + suffix;
  if (
    db.decisions.some((d) => d.workspaceId === workspaceId && d.id === id) ||
    db.experiments.some((e) => e.workspaceId === workspaceId && e.id === expId)
  )
    throw new ResearchError('Duplicate research identifier');
  const { proposal, context, objective, facts } = study;
  const now = new Date().toISOString();
  const label = 'One consented supporting interview — ' + proposal.signal;
  db.decisions.unshift({
    id,
    workspaceId,
    shortTitle: proposal.title.slice(0, 80),
    fullTitle: objective,
    subtitle: context.industry,
    budget: 0,
    timeline: 'Unspecified',
    commitment: objective,
    status: 'NEEDS REVIEW',
    lastUpdated: now,
    nextActionLabel: 'Review validation plan',
    nextActionTarget: 'decisions',
    acceptanceCriteria: [
      {
        id: criterion,
        label,
        currentCount: 0,
        requiredCount: 1,
        status: 'UNKNOWN',
        causalSummary: 'Web context does not count as customer demand.',
      },
    ],
    assumptions: [
      {
        id: 'ASM-' + suffix,
        title: proposal.hypothesis,
        status: 'OPEN',
        detail: criterion + ' · Basis: ' + facts[proposal.basis].excerpt,
      },
    ],
    evidence: facts.map((f, i) => ({
      id: 'WEB-' + suffix + '-' + i,
      title: f.kind + ' · ' + f.organization + ' · ' + f.stance,
      timestamp: f.retrieved,
      source: f.url,
      quote: f.excerpt,
      affects: 'ASM-' + suffix,
      status: 'VERIFIED',
      accepted: false,
      versionHash: hash(JSON.stringify(f)),
    })),
    missingInfo: { summary: study.uncertainty, linkedExperimentId: expId },
    consequencesSummary: study.uncertainty,
  });
  db.experiments.unshift({
    id: expId,
    workspaceId,
    title: proposal.title,
    status: 'AWAITING APPROVAL',
    subtitle: context.profile,
    linkedDecisionId: id,
    linkedCriterionId: criterion,
    description: proposal.question,
    method: 'Interview',
    budgetCap: '0',
    duration: 'Until response',
    responsesCurrent: 0,
    responsesTarget: 1,
    successCriteria: label,
    channels: [
      { label: 'Public AI-guided web interview', status: 'SUPPORTED' },
      { label: 'Email', status: 'NOT CONNECTED' },
    ],
    shareUrl: '',
    study,
  });
  db.auditEvents.unshift({
    id: 'AUD-' + suffix,
    workspaceId,
    action: 'RESEARCH_VERIFIED',
    actor: 'Research agent',
    timestamp: now,
    meta: id + ' · ' + facts.length + ' exact excerpts · ' + expId + ' awaiting founder approval',
  });
  job.status = 'COMPLETED';
  job.result = { decisionId: id, experimentId: expId };
  job.payload = { objective, stage: 'Awaiting founder launch' };
  job.updatedAt = now;
  delete job.error;
  delete job.leaseExpiresAt;
}

// Lease identity is captured by value. Never publish results from an expired or cancelled attempt.
export async function executeAgent(job: StoredJob) {
  const { workspaceId, id, leaseExpiresAt } = job;
  const locate = (db: AppDatabase) =>
    db.jobs.find(
      (j) =>
        j.workspaceId === workspaceId &&
        j.id === id &&
        j.status === 'RUNNING' &&
        j.leaseExpiresAt === leaseExpiresAt &&
        Date.parse(leaseExpiresAt!) > Date.now(),
    );
  const active = () => !!locate(dbInstance.getDb());
  const permit = async (fallback = false) => {
    if (!active() || !reserveAI(workspaceId)) throw new ResearchError('Quota exhausted or lease inactive', false);
    if (fallback) {
      const day = new Date().toISOString().slice(0, 10);
      dbInstance.commit(
        (db) => {
          const count = db.searchUsage?.day === day ? db.searchUsage.count : 0;
          if (count >= 25) throw new ResearchError('Daily Tavily search cap reached', false);
          db.searchUsage = { day, count: count + 1 };
        },
        { requireCurrentRevision: true },
      );
    }
    await dbInstance.awaitDurableCommit();
    if (!active()) throw new ResearchError('Inactive lease');
  };
  const state = structuredClone(job.payload) as Progress;
  async function checkpoint(stage: string) {
    state.stage = stage;
    dbInstance.commit(
      (db) => {
        const current = locate(db);
        if (!current) throw new ResearchError('Inactive lease');
        current.payload = structuredClone(state);
        current.updatedAt = new Date().toISOString();
      },
      { requireCurrentRevision: true },
    );
    await dbInstance.awaitDurableCommit();
  }
  try {
    const { objective } = objectiveSchema.parse({ objective: state.objective });
    if (!state.context) {
      state.context = await plan(permit, objective);
      await checkpoint('Market research');
    }
    const context = state.context;
    state.pages ??= [];
    state.providers ??= [];
    while (true) {
      while (state.providers.length < (state.recovery ? 4 : state.expanded ? 3 : 2)) {
        const index = state.providers.length;
        const { query, role, excluded } = discoveryRequest(context, index, state.focus ?? 'gaps', state.pages);
        researchTrace.publish(
          'discovery query ' + (index + 1) + ' focus ' + role + ' excluded domains ' + excluded.length,
        );
        const result = await research(permit, query, active, excluded);
        state.providers.push(result.provider);
        for (const page of result.pages)
          if (!state.pages.some((p) => p.hash === page.hash)) state.pages.push(page);
        await checkpoint(state.providers.length === 1 ? 'Buyer discovery' : 'Verifying sources and fit');
      }
      if (state.prior && state.focus !== 'gaps' && state.firstNewPage === state.pages.length)
        state.analysis = state.prior;
      state.analysis ??= await analyze(
        permit,
        context,
        state.pages,
        state.prior,
        state.firstNewPage,
        objective,
        state.focus,
      );
      researchTrace.publish(
        'analysis retained ' + (state.prior?.facts.length ?? 0) + ' total ' + state.analysis.facts.length,
      );
      const matches = qualified(state.analysis);
      const vendors = state.analysis.facts.filter((f) => f.kind === 'competitor').length;
      researchTrace.publish('qualification competitors ' + vendors + ' independent buyers ' + matches.length);
      const distinct = matches.some((buyer) =>
        state.analysis!.facts.some(
          (f) =>
            f.kind === 'competitor' &&
            new URL(f.url).hostname.replace(/^www\./, '') !== new URL(buyer.url).hostname.replace(/^www\./, ''),
        ),
      );
      const gaps = ['pricing', 'problem', 'segment'].filter(
        (kind) => !state.analysis!.facts.some((f) => f.kind === kind),
      );
      if (distinct && (state.expanded || !gaps.length)) {
        if (gaps.length && !state.analysis.uncertainty.startsWith('Missing:'))
          state.analysis.uncertainty = 'Missing: ' + gaps.join(', ') + '. ' + state.analysis.uncertainty;
        break;
      }
      if (state.expanded && !state.pages.length) {
        state.providers = [];
        delete state.analysis;
        await checkpoint('Retrying inaccessible sources');
        throw new ResearchError('Insufficient independent competitor or buyer evidence');
      }
      if (state.recovery) throw new ResearchError('Insufficient independent competitor or buyer evidence', false);
      // Persist the next search intent before yielding to the worker retry.
      state.recovery = !!state.expanded;
      state.expanded = true;
      state.focus = !matches.length ? 'buyer' : !vendors ? 'vendor' : 'gaps';
      if (state.focus === 'gaps') context.gapQuery = (gaps.join(' ') + ' ' + context.gapQuery).slice(0, 300);
      state.prior = state.analysis;
      state.firstNewPage = state.pages.length;
      delete state.analysis;
      await checkpoint('Investigating missing evidence');
      if (state.recovery && job.attempts < job.maxAttempts)
        throw new ResearchError('Insufficient evidence, scheduled fresh targeted search');
    }
    delete state.pages;
    delete state.prior;
    delete state.firstNewPage;
    await checkpoint('Designing validation');
    const analysis = state.analysis;
    const proposal = await propose(permit, objective, context, analysis);
    const drafts = qualified(analysis).map((f) => ({
      organization: f.organization,
      source: f.url,
      channel: f.channel,
      body:
        'Hello ' +
        f.organization +
        ' team, I saw “' +
        f.excerpt +
        '” on your site. Would you join a voluntary interview? ' +
        proposal.question,
    }));
    const study = { ...analysis, objective, context, providers: state.providers, proposal, drafts, jobId: id };
    dbInstance.commit(
      (db) => {
        const current = locate(db);
        if (current) materialize(db, current, study);
      },
      { requireCurrentRevision: true },
    );
  } catch (error) {
    if (active()) {
      const reason = error instanceof ResearchError ? error.message : 'Research failed or timed out';
      researchTrace.publish('worker attempt ' + job.attempts + ' ' + reason);
      const failed = dbInstance.failJobWithRetry(id, reason, !(error instanceof ResearchError) || error.retryable);
      if (failed?.status === 'FAILED')
        dbInstance.commit((db) => {
          const target = db.jobs.find((j) => j.id === id && j.workspaceId === workspaceId);
          if (target) {
            delete target.payload.pages;
            delete target.idempotencyKey;
          }
        });
    }
  }
}

// Both launch and read APIs must agree on when replacing a participant link is safe.
export function canRenewStudy(
  session: AppDatabase['interviewSessions'][string] | undefined,
  stale: boolean,
  supported: boolean,
) {
  if (!session) return false;
  if (session.status === 'COMPLETED') return !supported;
  return (
    session.status === 'WITHDRAWN' ||
    Date.parse(session.expiresAt) <= Date.now() ||
    (stale && !session.responses.length)
  );
}

export function hasResearchResponse(
  db: AppDatabase,
  exp: AppDatabase['experiments'][number],
  decision: AppDatabase['decisions'][number],
) {
  const session = db.interviewSessions[exp.activeToken ?? ''];
  return (
    !!session &&
    exp.workspaceId === decision.workspaceId &&
    exp.linkedDecisionId === decision.id &&
    session.workspaceId === decision.workspaceId &&
    session.experimentId === exp.id &&
    session.consentGiven &&
    session.status === 'COMPLETED' &&
    session.countedAsVerifiedEvidence &&
    decision.evidence.some(
      (e) =>
        e.id === session.linkedEvidenceId &&
        e.accepted &&
        e.status === 'VERIFIED' &&
        (session.answerHash ?? e.versionHash) === hash(session.responses.map((r) => r.answer).join(' ')),
    )
  );
}
