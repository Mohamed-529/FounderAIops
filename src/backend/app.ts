import { canRenewStudy, hasResearchResponse, outreachSchema } from './agent.ts';
import { objectiveSchema, hash, matchesSignal } from './research.ts';
import { authenticate, createQuickSession, judge, lookup, provisionJudge, register, registration, reserveAI, type Identity } from './founders.ts';
import express from 'express';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import {
  AcceptEvidenceSchema,
  AuthLoginSchema,
  ChallengeEvidenceSchema,
  CreateDecisionSchema,
  CreateExperimentSchema,
  ExtractDecisionSchema,
  ExtractedDecisionOutputSchema,
  FounderJudgmentSchema,
  IngestEvidenceSchema,
  LaunchExperimentSchema,
  PublicInterviewCompleteSchema,
  PublicInterviewResponseSchema,
  ReclassifyEvidenceSchema,
  ResolveDisagreementSchema,
  SimulateRegressionSchema,
  VerifyEvidenceSchema,
} from './schemas.ts';
import {
  type AppDatabase,
  computeDecisionVersionHash,
  dbInstance,
  DocumentSizeLimitError,
  StaleCommitError,
  redactMongoSecrets,
  type StoredDecision,
  verifyAuditChain,
} from './persistence.ts';
import {
  type AuthPrincipal,
  extractBearerFromRequest,
  isProductionPasscodeConfigured,
  issueSessionToken,
  verifyPasscodeAgainstEnv,
  verifySessionToken,
  WORKSPACE_USERS,
} from './auth.ts';
import { needsSemanticModel, classifyEvidenceHybrid, classifyEvidenceText, stripMarkdownJsonFences } from './classifier.ts';
import { validateProductionReadiness } from './env.ts';
import { verifyEvidenceProvenance } from './provenance.ts';
import {
  buildInterviewSession,
  getAuthorizedPublicSession,
  checkCompletion,
  recordInterviewResponse,
  completeInterviewSession,
  withdrawParticipantSession,
  abandonInterviewSession,
  resumeInterviewSession,
  propagateDecisionCascade,
  escalateContradiction,
  ensureRevalidationExperimentDraft,
  matchesCriterionToken,
  textReferencesId,
  nextNumericId,
} from './experiments.ts';
import {
  analyzeAdversarialFalsification,
  buildHumanDisagreementQueue,
  computeDependencyGraph,
  detectCycle,
  runAutonomousExpiryMonitor,
  simulatePreCommitmentRegression,
} from './regression.ts';

export interface ApiAppOptions {
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
  allowLoopbackProvenanceForTest?: boolean;
}

interface AuthenticatedRequest extends express.Request {
  auth?: AuthPrincipal;
  workspaceId?: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function containsUnsafeKey(obj: unknown, depth = 0): boolean {
  if (depth > 8 || !obj || typeof obj !== 'object') return false;
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype' || key.startsWith('$')) {
      return true;
    }
    const val = (obj as Record<string, unknown>)[key];
    if (val && typeof val === 'object' && containsUnsafeKey(val, depth + 1)) {
      return true;
    }
  }
  return false;
}

function resolvePublicOrigin(req: express.Request): string {
  const envUrl = process.env.APP_URL;
  if (envUrl && envUrl.trim() && !envUrl.includes('MY_APP_URL')) {
    try {
      const configured = new URL(envUrl);
      if (['https:', 'http:'].includes(configured.protocol)) return configured.origin;
    } catch {
      // Production startup rejects invalid origins. Local previews use the request host.
    }
  }
  return `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
}

function applyEvidenceDeltaAndCascade(
  db: AppDatabase,
  dec: StoredDecision,
  affectedCriteriaStr: string,
  wasActive: boolean,
  isNowActive: boolean
): void {
  const delta = (isNowActive ? 1 : 0) - (wasActive ? 1 : 0);
  if (delta !== 0) {
    for (const ac of dec.acceptanceCriteria) {
      if (!matchesCriterionToken(affectedCriteriaStr, ac.id)) continue;
      const study = db.experiments.find(e => e.study && e.workspaceId === dec.workspaceId &&
        e.linkedDecisionId === dec.id && e.linkedCriterionId === ac.id);
      ac.currentCount = study ? Number(hasResearchResponse(db, study, dec)) : Math.max(0, ac.currentCount + delta);
      ac.status = ac.currentCount >= ac.requiredCount ? 'PASS' : 'FAIL';
      ac.causalSummary =
        ac.status === 'PASS'
          ? `${ac.id} PASSED: ${ac.currentCount}/${ac.requiredCount} verified customer evidence items active.`
          : `${ac.id} FAILED: ${ac.currentCount} of ${ac.requiredCount} required verified evidence items remain.`;
      if (ac.status === 'FAIL') {
        ensureRevalidationExperimentDraft(db, dec, ac.id);
      }
    }
  }

  const anyFail = dec.acceptanceCriteria.some((c) => c.status === 'FAIL');
  const allPass = dec.acceptanceCriteria.length > 0 && dec.acceptanceCriteria.every((c) => c.status === 'PASS');

  if (anyFail) {
    dec.status = 'REVALIDATION';
  } else if (allPass) {
    dec.status = 'NEEDS REVIEW';
  }

  for (const asm of dec.assumptions) {
    const linkedCriteria = dec.acceptanceCriteria.filter((c) => textReferencesId(asm.detail, c.id));
    if (linkedCriteria.length > 0) {
      asm.status = linkedCriteria.some((c) => c.status === 'FAIL')
        ? 'AT RISK'
        : linkedCriteria.every((c) => c.status === 'PASS')
          ? 'VALID'
          : 'OPEN';
    }
  }

  dec.lastUpdated = new Date().toISOString().replace('T', ' ').substring(0, 16) + ' UTC';
  propagateDecisionCascade(db, dec);

}

export function createApiApp(options?: ApiAppOptions): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.FOUNDEROPS_TRUST_PROXY === '1' ? 1 : false);
  const rateLimitMax = options?.rateLimitMax ?? 120;
  const rateLimitWindowMs = options?.rateLimitWindowMs ?? 60_000;

  let sseClients: Array<{ id: string; sid: string; exp: number; workspaceId: string; res: express.Response }> = [];

  function broadcastSseEvent(eventType: string, payload: Record<string, unknown>, workspaceId: string | undefined) {
    const emit = () => {
      const data = JSON.stringify({ type: eventType, payload, timestamp: new Date().toISOString() });
      for (const client of sseClients) {
        if (workspaceId && client.workspaceId === workspaceId && Date.now() < client.exp && !dbInstance.getDb().revokedSessions?.[client.sid]) {
          client.res.write(`data: ${data}\n\n`);
        }
      }
    };
    if (dbInstance.isMongoActive()) {
      void dbInstance.awaitDurableCommit().then(emit, () => {});
      return;
    }
    emit();
  }

  // Per-instance write serialization & acknowledged durability barrier when MongoDB Atlas is active
  let mutationMutex: Promise<void> = Promise.resolve();
  const READ_ONLY_POST_PATHS = new Set([
    '/api/v1/auth/demo-session',
    '/api/v1/monitor/simulate',
    '/api/v1/evidence/verify',
  ]);
  const isReadOnlyRequest = (req: express.Request): boolean => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
    if (READ_ONLY_POST_PATHS.has(req.path) || req.path.endsWith('/falsify')) return true;
    return false;
  };

  app.use((req, res, next) => {
    const startCommitGen = dbInstance.getCommitGeneration();
    let releaseLock: (() => void) | null = null;
    const releaseOnce = () => {
      if (releaseLock) {
        const fn = releaseLock;
        releaseLock = null;
        fn();
      }
    };
    (res.locals as Record<string, unknown>).releaseMutationLock = releaseOnce;

    const rawJson = res.json.bind(res);
    let handlingPersistenceError = false;
    res.json = ((body?: unknown) => {
      const committedDuringReq = dbInstance.getCommitGeneration() !== startCommitGen;
      if (!handlingPersistenceError && dbInstance.isMongoActive() && committedDuringReq) {
        void dbInstance
          .awaitDurableCommit()
          .then(() => {
            releaseOnce();
            rawJson(body);
          })
          .catch((err: unknown) => {
            handlingPersistenceError = true;
            releaseOnce();
            if (err instanceof StaleCommitError) {
              res.status(409);
              rawJson({ error: 'STALE_VERSION_PRECONDITION: ' + err.message });
              return;
            }
            if (err instanceof DocumentSizeLimitError) {
              res.status(413);
              rawJson({ error: err.message, byteLength: err.byteLength, limitBytes: err.limitBytes });
              return;
            }
            res.status(503);
            rawJson({
              error: 'DATABASE_WRITE_FAILED: Persistence to MongoDB Atlas failed; state rolled back.',
              detail: redactMongoSecrets(err),
            });
          });
        return res;
      }
      releaseOnce();
      return rawJson(body);
    }) as typeof res.json;

    res.on('finish', releaseOnce);
    res.on('close', releaseOnce);

    if (dbInstance.isMongoActive() && !isReadOnlyRequest(req)) {
      const prev = mutationMutex;
      let unlock!: () => void;
      mutationMutex = new Promise<void>((resolve) => {
        unlock = resolve;
      });
      releaseLock = unlock;
      void prev.then(() => next());
      return;
    }

    next();
  });

  // Defense-in-depth HTTP response headers (iframe-compatible: no X-Frame-Options)
  app.use((_req, res, next) => {
    if (_req.path.startsWith('/api/') || _req.path.startsWith('/i/')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', _req.path.startsWith('/i/') ? 'no-referrer' : 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Strict JSON body cap (64 KB) + NoSQL/prototype key injection guard
  app.use(express.json({ limit: '64kb' }));
  app.use((req, res, next) => {
    if (req.body && containsUnsafeKey(req.body)) {
      res.status(400).json({ error: 'Rejected payload containing disallowed operator or prototype keys.' });
      return;
    }
    next();
  });

  // Sliding-window rate limiter for sensitive / public routes
  const rateBuckets = new Map<string, number[]>();
  const rateLimit = (bucketName: string, maxRequests = rateLimitMax) => {
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const clientKey = `${bucketName}:${req.ip || req.socket.remoteAddress || 'local'}`;
      const now = Date.now();
      const windowStart = now - rateLimitWindowMs;

      if (rateBuckets.size > 200) {
        for (const [k, list] of rateBuckets.entries()) {
          const filtered = list.filter((ts) => ts > windowStart);
          if (filtered.length === 0) rateBuckets.delete(k);
          else rateBuckets.set(k, filtered);
        }
      }

      const timestamps = (rateBuckets.get(clientKey) || []).filter((ts) => ts > windowStart);

      if (timestamps.length >= maxRequests) {
        const retryAfterSec = Math.max(1, Math.ceil((timestamps[0]! + rateLimitWindowMs - now) / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          error: 'Rate limit exceeded. Please retry later.',
          retryAfterSeconds: retryAfterSec,
        });
        return;
      }

      timestamps.push(now);
      rateBuckets.set(clientKey, timestamps);
      next();
    };
  };

  // Real Signed Bearer Token Authentication & Strict Tenant Isolation Middleware
  const requireAuth = (req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) => {
    const queryToken =
      req.path === '/api/v1/events' && typeof req.query.token === 'string' ? req.query.token : undefined;
    const rawToken = extractBearerFromRequest(req.headers.authorization, queryToken);
    if (!rawToken) {
      res.status(401).json({ error: 'Authentication required. Provide a valid Authorization: Bearer token.' });
      return;
    }

    const verification = verifySessionToken(rawToken);
    if (!verification.valid) {
      res.status(401).json({ error: verification.reason });
      return;
    }

    const principal = verification.principal;
    const currentDb = dbInstance.getDb();
    const owner = lookup(principal.email);
    if (principal.role !== 'founder') {
      res.status(403).json({ error: 'Founder required.' });
      return;
    }
    if (!owner || owner.userId !== principal.userId || owner.workspaceId !== principal.workspaceId ||
        owner.role !== principal.role || !principal.sid || currentDb.revokedSessions?.[principal.sid] ||
        (principal.demoMode && isProductionPasscodeConfigured())) {
      res.status(401).json({ error: 'Session invalid or revoked.' });
      return;
    }
    const workspaceExists = currentDb.workspaces.some((w) => w.workspaceId === principal.workspaceId);
    if (!workspaceExists) {
      res.status(403).json({ error: 'Forbidden: Authenticated workspace does not exist.' });
      return;
    }

    const requestedWsHeader = req.headers['x-workspace-id'];
    if (typeof requestedWsHeader === 'string' && requestedWsHeader.trim()) {
      if (requestedWsHeader.trim() !== principal.workspaceId) {
        res.status(403).json({ error: 'Forbidden: Cross-workspace access rejected.' });
        return;
      }
    }

    req.auth = principal;
    req.workspaceId = principal.workspaceId;
    next();
  };

  // ---------------------------------------------------------------------------
  // Health & Auth Routes
  // ---------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    const storage = dbInstance.getStorageStatus();
    const readiness = validateProductionReadiness(storage);
    res.json({
      ok: true,
      geminiConfigured: Boolean(getGeminiClient()),
      geminiModel: 'gemini-3.5-flash-lite',
      storage,
      authRequired: isProductionPasscodeConfigured(),
      productionReadiness: readiness,
      version: 'v1',
    });
  });

  app.get('/api/ready', async (_req, res) => {
    const baseStorage = dbInstance.getStorageStatus();
    const storage = baseStorage.mongoConfigured ? await dbInstance.pingMongo() : baseStorage;
    const readiness = validateProductionReadiness(storage);
    if (readiness.isProduction && !readiness.readyForProduction) {
      res.status(503).json({
        ready: false,
        error: 'PRODUCTION_FAIL_CLOSED: Required production services or secrets are unavailable.',
        readiness,
      });
      return;
    }
    res.json({
      ready: readiness.readyForProduction,
      mode: readiness.isProduction ? 'production' : 'development',
      readiness,
    });
  });

  app.get('/api/v1/auth/status', (_req, res) => {
    const passcodeEnforced = isProductionPasscodeConfigured();
    res.json({
      authRequired: passcodeEnforced,
      demoWorkspaceAvailable: !passcodeEnforced,
    });
  });

  app.post('/api/v1/auth/demo-session', rateLimit('auth-demo', 60), (_req, res) => {
    if (isProductionPasscodeConfigured()) {
      res.status(403).json({
        error: 'Demo session disabled: FOUNDEROPS_ADMIN_PASSCODE is configured. Sign in via /api/v1/auth/login.',
      });
      return;
    }
    const demoUser = WORKSPACE_USERS.find((u) => u.workspaceId === 'ws-dental-demo-01');
    if (!demoUser) {
      res.status(500).json({ error: 'Demo workspace user not configured.' });
      return;
    }
    const token = issueSessionToken({
      userId: demoUser.userId,
      email: demoUser.email,
      founderName: demoUser.founderName,
      workspaceId: demoUser.workspaceId,
      role: demoUser.role,
      demoMode: true,
    });
    res.json({ token, user: { ...demoUser, demoMode: true } });
  });

  function signedIn(res: express.Response, identity: Identity, demoMode = false) {
    const user = { ...identity, demoMode };
    res.json({ token: issueSessionToken(user), user });
  }

  app.post('/api/v1/auth/quick-session', rateLimit('auth-quick', Math.min(5, rateLimitMax)), async (_req, res, next) => {
    try {
      const identity = await createQuickSession();
      signedIn(res.status(201), identity);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/v1/auth/register', rateLimit('auth-register', Math.min(5, rateLimitMax)), async (req, res, next) => {
    const parsed = registration.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide a name, valid email and password of 12–128 characters.' });
      return;
    }
    try {
      const identity = await register(parsed.data);
      if (!identity) {
        res.status(409).json({ error: 'Account unavailable. Try signing in.' });
        return;
      }
      signedIn(res.status(201), identity);
    } catch (error) { next(error); }
  });

  app.post('/api/v1/auth/login', rateLimit('auth-login', Math.min(rateLimitMax, 20)), async (req, res, next) => {
    const parsed = AuthLoginSchema.safeParse({ email: req.body?.email, passcode: req.body?.password ?? req.body?.passcode });
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid credentials payload.' });
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const password = parsed.data.passcode;
    const legacy = WORKSPACE_USERS.find(u => u.email === email);
    try {
      const judgeSecret = process.env.FOUNDEROPS_JUDGE_PASSCODE;
      if (email === judge.email && judgeSecret && judgeSecret.trim().length >= 12 &&
          judgeSecret !== process.env.FOUNDEROPS_ADMIN_PASSCODE && verifyPasscodeAgainstEnv(password, judgeSecret)) {
        provisionJudge();
        signedIn(res, judge);
        return;
      }
      if (legacy && verifyPasscodeAgainstEnv(password, isProductionPasscodeConfigured()
        ? process.env.FOUNDEROPS_ADMIN_PASSCODE! : 'founderops-demo')) {
        signedIn(res, legacy, !isProductionPasscodeConfigured());
        return;
      }
      const founder = legacy ? undefined : await authenticate(email, password);
      if (founder) signedIn(res, founder);
      else res.status(401).json({ error: 'Invalid workspace email or password.' });
    } catch (error) { next(error); }
  });

  app.post('/api/v1/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    const { sid, exp } = req.auth!;
    dbInstance.commit(db => {
      const active = Object.entries(db.revokedSessions ?? {}).filter(([, until]) => until > Date.now());
      db.revokedSessions = { ...Object.fromEntries(active), [sid!]: exp };
    });
    for (const client of sseClients) if (client.sid === sid) client.res.end();
    res.json({ success: true });
  });

  // Public follow-ups are charged to the experiment owner, never an asserted header.
  async function allowAI(workspaceId: string, res: express.Response) {
    if (!getGeminiClient()) return true;
    try {
      if (!reserveAI(workspaceId)) {
        res.status(429).json({ error: 'Daily AI limit reached. Try again after midnight UTC.' });
        return false;
      }
      if (dbInstance.isMongoActive()) await dbInstance.awaitDurableCommit();
      return true;
    } catch (err) {
      res.status(err instanceof StaleCommitError ? 409 : 503).json({ error: 'AI reservation unavailable.' });
      return false;
    }
  }

  app.get('/api/v1/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.auth });
  });

  // ---------------------------------------------------------------------------
  // Workspace & Decision Routes (All Protected by requireAuth)
  // ---------------------------------------------------------------------------
  app.get('/api/v1/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
    const currentDb = dbInstance.getDb();
    const ws = currentDb.workspaces.find((w) => w.workspaceId === req.workspaceId);
    res.json(ws || currentDb.workspaces[0]);
  });

  app.post('/api/v1/workspace/reset', requireAuth, (req: AuthenticatedRequest, res) => {
    const workspaceId = req.workspaceId!;
    if (process.env.NODE_ENV === 'production' || dbInstance.getStorageStatus().mongoConnected || !req.auth?.demoMode || req.auth.role !== 'founder' ||
        !dbInstance.getDb().workspaces.some(w => w.workspaceId === workspaceId && w.isDemoScenario)) {
      res.status(403).json({ error: 'Reset limited to local demo founders.' });
      return;
    }
    dbInstance.resetWorkspace(workspaceId);
    broadcastSseEvent('WORKSPACE_RESET', { workspaceId }, workspaceId);
    res.json({ success: true, workspaceId });
  });

  app.get('/api/v1/decisions', requireAuth, (req: AuthenticatedRequest, res) => {
    const currentDb = dbInstance.getDb();
    const wsDecisions = currentDb.decisions
      .filter((d) => d.workspaceId === req.workspaceId)
      .map((d) => ({ ...d, versionHash: computeDecisionVersionHash(d) }));
    res.json(wsDecisions);
  });

  app.post('/api/v1/decisions', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = CreateDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid decision payload.' });
      return;
    }

    const workspaceId = req.workspaceId!;
    const actorName = req.auth!.founderName;
    const idempotencyKey =
      typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'].trim() : undefined;

    if (idempotencyKey) {
      const prior = dbInstance
        .getDb()
        .auditEvents.find((a) => a.workspaceId === workspaceId && a.action === 'DECISION_CREATED' && a.idempotencyKey === idempotencyKey);
      if (prior?.responseSnapshot) {
        res.status(200).json({ ...prior.responseSnapshot, idempotentReplay: true });
        return;
      }
    }

    const nowTs = new Date().toISOString().replace('T', ' ').substring(0, 16) + ' UTC';
    const input = parsed.data;
    if (input.status !== 'NEEDS REVIEW' || input.evidence.length ||
        input.acceptanceCriteria.some(c => c.currentCount !== 0 || c.status === 'PASS') ||
        input.assumptions.some(a => a.status === 'VALID')) {
      res.status(400).json({ error: 'New decisions must start unverified. Submit evidence separately.' });
      return;
    }
    const wsDecisions = dbInstance.getDb().decisions.filter((d) => d.workspaceId === workspaceId);
    if (wsDecisions.some((d) => d.id === input.id)) {
      res.status(409).json({ error: `Decision ${input.id} already exists in this workspace.` });
      return;
    }

    if (input.dependentOn) {
      if (input.dependentOn === input.id) {
        res.status(400).json({ error: `Circular dependency rejected: ${input.id} cannot depend on itself.` });
        return;
      }
      const depEdges = wsDecisions
        .filter((d) => Boolean(d.dependentOn))
        .map((d) => ({ from: d.dependentOn!, to: d.id, status: 'ACTIVE' as const }));
      depEdges.push({ from: input.dependentOn, to: input.id, status: 'ACTIVE' as const });
      if (detectCycle(depEdges)) {
        res.status(400).json({
          error: `Circular dependency rejected: ${input.id} -> ${input.dependentOn} creates a dependency cycle.`,
        });
        return;
      }
    }

    const stored: StoredDecision = {
      id: input.id,
      workspaceId,
      shortTitle: input.shortTitle,
      fullTitle: input.fullTitle || input.shortTitle,
      subtitle: input.subtitle || input.timeline,
      status: input.status,
      budget: input.budget,
      timeline: input.timeline,
      lastUpdated: input.lastUpdated || nowTs,
      commitment: input.commitment || input.shortTitle,
      dependentOn: input.dependentOn,
      nextActionLabel: input.nextActionLabel,
      nextActionTarget: input.nextActionTarget,
      acceptanceCriteria: input.acceptanceCriteria,
      assumptions: input.assumptions,
      missingInfo: input.missingInfo,
      evidence: input.evidence.map((ev) => ({
        ...ev,
        versionHash:
          ev.versionHash ||
          crypto.createHash('sha256').update(`${ev.id}:${ev.status}:${ev.quote}`).digest('hex'),
      })),
      consequencesSummary: input.consequencesSummary,
    };

    const versionHash = computeDecisionVersionHash(stored);
    const responseBody = { ...stored, versionHash };

    dbInstance.commit((d) => {
      d.decisions.unshift(stored);
      d.auditEvents.unshift({
        id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        workspaceId,
        action: 'DECISION_CREATED',
        meta: `Created commitment ${stored.id}: ${stored.shortTitle}`,
        timestamp: new Date().toISOString(),
        actor: actorName,
        idempotencyKey,
        responseSnapshot: structuredClone(responseBody),
      });
    });

    broadcastSseEvent('DECISION_CREATED', { decisionId: stored.id }, workspaceId);
    res.status(201).json(responseBody);
  });

  // Ingest verified evidence onto ANY decision (exact provenance + hybrid 4-class classification + cascade + snapshot)
  app.post('/api/v1/decisions/:id/evidence', requireAuth, rateLimit('evidence-ingest'), async (req: AuthenticatedRequest, res) => {
    const decisionId = req.params.id;
    const parsed = IngestEvidenceSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid evidence payload.' });
      return;
    }

    const workspaceId = req.workspaceId!;
    const actorName = req.auth!.founderName;
    const currentDecision = dbInstance
      .getDb()
      .decisions.find((item) => item.id === decisionId && item.workspaceId === workspaceId);
    if (!currentDecision) {
      res.status(404).json({ error: 'Decision not found.' });
      return;
    }

    const { id, title, excerpt, sourceContent, sourceUrl, sourceLabel, affects, expiresAt, useLiveAi } = parsed.data;
    const provenance = await verifyEvidenceProvenance({
      excerpt,
      sourceContent,
      sourceUrl,
      allowLoopbackForTest: options?.allowLoopbackProvenanceForTest,
    });

    if (!provenance.verified) {
      res.status(400).json({
        error: provenance.reason,
        verified: false,
        fabricatedQuoteRejected: provenance.fabricatedQuoteRejected,
        classification: provenance.classification,
      });
      return;
    }

    if (useLiveAi && needsSemanticModel(excerpt) && !await allowAI(workspaceId, res)) return;
    const classification = await classifyEvidenceHybrid(excerpt, { useLiveAi });
    if (classification.classification === 'MALICIOUS_INJECTION') {
      res.status(400).json({
        error: 'Evidence rejected due to prompt injection detection.',
        classification,
      });
      return;
    }

    const evidenceId = id || `EV-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
    const latestDecision = dbInstance
      .getDb()
      .decisions.find((item) => item.id === decisionId && item.workspaceId === workspaceId);
    if (!latestDecision) {
      res.status(404).json({ error: 'Decision not found.' });
      return;
    }
    // Check after asynchronous verification so concurrent submissions cannot reuse an ID.
    if (latestDecision.evidence.some((ev) => ev.id === evidenceId)) {
      res.status(409).json({ error: 'Evidence ID already exists on this decision.' });
      return;
    }
    const isSupporting = classification.classification === 'SUPPORTING';
    const storedStatus: 'VERIFIED' | 'DISPUTED' = isSupporting ? 'VERIFIED' : 'DISPUTED';
    const fullTs = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
    const versionHash = crypto.createHash('sha256').update(`${evidenceId}:${storedStatus}:${excerpt}`).digest('hex');

    let nextDecisionHash = '';
    let decisionStatusAfter = latestDecision.status;
    try {
      dbInstance.commit((d) => {
      const dec = d.decisions.find((item) => item.id === decisionId && item.workspaceId === workspaceId);
      if (!dec) return;

      dec.evidence.unshift({
        id: evidenceId,
        title,
        status: storedStatus,
        timestamp: fullTs,
        expiresAt,
        quote: `"${excerpt}"`,
        source:
          sourceLabel ||
          `${sourceUrl || 'Verified transcript'} · offsets [${provenance.startOffset}..${provenance.endOffset}]`,
        affects,
        accepted: isSupporting,
        challengeNote:
          classification.classification === 'CONTRADICTORY'
            ? `Contradictory signal detected (${classification.source}): ${classification.reason}`
            : classification.classification === 'AMBIGUOUS'
              ? `Ambiguous/hedged signal routed to human disagreement queue (${classification.source})`
              : undefined,
        versionHash,
      });

      if (isSupporting) {
        applyEvidenceDeltaAndCascade(d, dec, affects, false, true);
      } else if (classification.classification === 'CONTRADICTORY') {
        escalateContradiction(d, dec, affects);
      } else if (dec.status === 'APPROVED') {
        dec.status = 'NEEDS REVIEW';
        propagateDecisionCascade(d, dec);
      }

      nextDecisionHash = computeDecisionVersionHash(dec);
      decisionStatusAfter = dec.status;
        d.auditEvents.unshift({
          id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          workspaceId,
          action: 'EVIDENCE_INGESTED',
          meta: `Ingested ${evidenceId} on ${decisionId} [${classification.classification}, source=${classification.source}]`,
          timestamp: new Date().toISOString(),
          actor: actorName,
        });
      });
    } catch (err: unknown) {
      if (err instanceof DocumentSizeLimitError) {
        res.status(413).json({ error: err.message, byteLength: err.byteLength, limitBytes: err.limitBytes });
        return;
      }
      throw err;
    }

    broadcastSseEvent('EVIDENCE_INGESTED', { decisionId, evidenceId, status: storedStatus }, workspaceId);
    res.status(201).json({
      success: true,
      decisionId,
      evidenceId,
      storedStatus,
      decisionStatus: decisionStatusAfter,
      decisionVersionHash: nextDecisionHash,
      provenance: {
        verified: provenance.verified,
        matchMode: provenance.matchMode,
        startOffset: provenance.startOffset,
        endOffset: provenance.endOffset,
        excerptHash: provenance.excerptHash,
        sourceHash: provenance.sourceHash,
      },
      classification,
      routedToDisagreementQueue: !isSupporting,
    });
  });

  // Mechanism 6 (RedAgent): Adversarial Assumption Falsification Analysis
  app.post('/api/v1/decisions/:id/falsify', requireAuth, (req: AuthenticatedRequest, res) => {
    const decisionId = req.params.id;
    const workspaceId = req.workspaceId!;
    const wsDecisions = dbInstance.getDb().decisions.filter((d) => d.workspaceId === workspaceId);
    const target = wsDecisions.find((d) => d.id === decisionId);
    if (!target) {
      res.status(404).json({ error: 'Decision not found.' });
      return;
    }
    const report = analyzeAdversarialFalsification(target, wsDecisions);
    res.json(report);
  });

  app.post(
    '/api/v1/decisions/:id/evidence/:evidenceId/reclassify',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const { id, evidenceId } = req.params;
      const parsed = ReclassifyEvidenceSchema.safeParse({
        status: req.body?.newStatus ?? req.body?.status,
        expectedVersionHash: req.body?.expectedVersionHash,
      });
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reclassification payload.' });
        return;
      }

      const { status: newStatus, expectedVersionHash } = parsed.data;
      const workspaceId = req.workspaceId!;
      const actorName = req.auth!.founderName;

      const currentDecision = dbInstance
        .getDb()
        .decisions.find((item) => item.id === id && item.workspaceId === workspaceId);
      if (!currentDecision) {
        res.status(404).json({ error: 'Decision not found.' });
        return;
      }
      const evidenceExists = currentDecision.evidence.some((ev) => ev.id === evidenceId);
      if (!evidenceExists) {
        res.status(404).json({ error: `Evidence ${evidenceId} not found on decision ${id}.` });
        return;
      }

      if (expectedVersionHash) {
        const actualHash = computeDecisionVersionHash(currentDecision);
        if (actualHash !== expectedVersionHash) {
          res.status(409).json({
            error: 'STALE_VERSION_PRECONDITION: Decision state changed since last read.',
            currentVersionHash: actualHash,
          });
          return;
        }
      }

      let nextVersionHash = '';
      dbInstance.commit((d) => {
        const dec = d.decisions.find((item) => item.id === id && item.workspaceId === workspaceId);
        if (!dec) return;

        const ev = dec.evidence.find((item) => item.id === evidenceId);
        if (!ev) return;

        const wasActive = ev.status === 'VERIFIED' && ev.accepted;
        ev.status = newStatus;
        ev.accepted = newStatus === 'VERIFIED';
        ev.versionHash = crypto.createHash('sha256').update(`${ev.id}:${ev.status}:${ev.quote}`).digest('hex');
        const isNowActive = ev.status === 'VERIFIED' && ev.accepted;

        applyEvidenceDeltaAndCascade(d, dec, ev.affects, wasActive, isNowActive);

        nextVersionHash = computeDecisionVersionHash(dec);
        d.auditEvents.unshift({
          id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          workspaceId,
          action: 'EVIDENCE_RECLASSIFIED',
          meta: `Reclassified ${evidenceId} on ${id} to ${newStatus}`,
          timestamp: new Date().toISOString(),
          actor: actorName,
        });
      });

      broadcastSseEvent('EVIDENCE_RECLASSIFIED', { decisionId: id, evidenceId, newStatus }, workspaceId);
      res.json({ success: true, decisionId: id, evidenceId, newStatus, versionHash: nextVersionHash });
    }
  );

  app.post(
    '/api/v1/decisions/:id/evidence/:evidenceId/challenge',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const { id, evidenceId } = req.params;
      const parsed = ChallengeEvidenceSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Challenge note is required.' });
        return;
      }

      const { note, expectedVersionHash } = parsed.data;
      const workspaceId = req.workspaceId!;
      const actorName = req.auth!.founderName;

      const currentDecision = dbInstance
        .getDb()
        .decisions.find((item) => item.id === id && item.workspaceId === workspaceId);
      if (!currentDecision) {
        res.status(404).json({ error: 'Decision not found.' });
        return;
      }
      if (!currentDecision.evidence.some((ev) => ev.id === evidenceId)) {
        res.status(404).json({ error: `Evidence ${evidenceId} not found on decision ${id}.` });
        return;
      }
      if (expectedVersionHash) {
        const actualHash = computeDecisionVersionHash(currentDecision);
        if (actualHash !== expectedVersionHash) {
          res.status(409).json({
            error: 'STALE_VERSION_PRECONDITION: Decision state changed since last read.',
            currentVersionHash: actualHash,
          });
          return;
        }
      }

      let nextVersionHash = '';
      dbInstance.commit((d) => {
        const dec = d.decisions.find((item) => item.id === id && item.workspaceId === workspaceId);
        if (!dec) return;
        const ev = dec.evidence.find((item) => item.id === evidenceId);
        if (!ev) return;

        const wasActive = ev.status === 'VERIFIED' && ev.accepted;
        ev.status = 'DISPUTED';
        ev.accepted = false;
        ev.challengeNote = note;
        ev.versionHash = crypto.createHash('sha256').update(`${ev.id}:DISPUTED:${note}:${ev.quote}`).digest('hex');

        applyEvidenceDeltaAndCascade(d, dec, ev.affects, wasActive, false);
        nextVersionHash = computeDecisionVersionHash(dec);

        d.auditEvents.unshift({
          id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          workspaceId,
          action: 'EVIDENCE_CHALLENGED',
          meta: `Recorded challenge on ${evidenceId} (${id}): ${note.slice(0, 80)}`,
          timestamp: new Date().toISOString(),
          actor: actorName,
        });
      });

      broadcastSseEvent('EVIDENCE_CHALLENGED', { decisionId: id, evidenceId }, workspaceId);
      res.json({ success: true, decisionId: id, evidenceId, status: 'DISPUTED', versionHash: nextVersionHash });
    }
  );

  app.post(
    '/api/v1/decisions/:id/evidence/:evidenceId/accept',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const { id, evidenceId } = req.params;
      const parsed = AcceptEvidenceSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid evidence acceptance payload.' });
        return;
      }

      const { accepted, expectedVersionHash } = parsed.data;
      const workspaceId = req.workspaceId!;
      const actorName = req.auth!.founderName;

      const currentDecision = dbInstance
        .getDb()
        .decisions.find((item) => item.id === id && item.workspaceId === workspaceId);
      if (!currentDecision) {
        res.status(404).json({ error: 'Decision not found.' });
        return;
      }
      const targetEv = currentDecision.evidence.find((ev) => ev.id === evidenceId);
      if (!targetEv) {
        res.status(404).json({ error: `Evidence ${evidenceId} not found on decision ${id}.` });
        return;
      }
      if (expectedVersionHash) {
        const actualHash = computeDecisionVersionHash(currentDecision);
        if (actualHash !== expectedVersionHash) {
          res.status(409).json({
            error: 'STALE_VERSION_PRECONDITION: Decision state changed since last read.',
            currentVersionHash: actualHash,
          });
          return;
        }
      }

      const desiredAccepted = typeof accepted === 'boolean' ? accepted : !targetEv.accepted;
      if (desiredAccepted && targetEv.status === 'WITHDRAWN') {
        res.status(400).json({
          error: 'Withdrawn evidence cannot be accepted directly; reclassify to VERIFIED first.',
        });
        return;
      }

      let nextAccepted = false;
      let nextVersionHash = '';
      dbInstance.commit((d) => {
        const dec = d.decisions.find((item) => item.id === id && item.workspaceId === workspaceId);
        if (!dec) return;
        const ev = dec.evidence.find((item) => item.id === evidenceId);
        if (!ev) return;

        const wasActive = ev.status === 'VERIFIED' && ev.accepted;
        nextAccepted = typeof accepted === 'boolean' ? accepted : !ev.accepted;
        ev.accepted = nextAccepted;
        if (nextAccepted && ev.status === 'DISPUTED') {
          ev.status = 'VERIFIED';
        }
        ev.versionHash = crypto
          .createHash('sha256')
          .update(`${ev.id}:${ev.status}:${ev.accepted}:${ev.quote}`)
          .digest('hex');
        const isNowActive = ev.status === 'VERIFIED' && ev.accepted;

        applyEvidenceDeltaAndCascade(d, dec, ev.affects, wasActive, isNowActive);
        nextVersionHash = computeDecisionVersionHash(dec);

        d.auditEvents.unshift({
          id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          workspaceId,
          action: 'EVIDENCE_ACCEPTANCE_UPDATED',
          meta: `Marked ${evidenceId} on ${id} as ${nextAccepted ? 'accepted' : 'unaccepted'}`,
          timestamp: new Date().toISOString(),
          actor: actorName,
        });
      });

      broadcastSseEvent('EVIDENCE_ACCEPTANCE_UPDATED', { decisionId: id, evidenceId, accepted: nextAccepted }, workspaceId);
      res.json({ success: true, decisionId: id, evidenceId, accepted: nextAccepted, versionHash: nextVersionHash });
    }
  );

  app.post('/api/v1/decisions/:id/judgment', requireAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    if (req.auth?.role !== 'founder') {
      res.status(403).json({ error: 'Founder judgment required.' });
      return;
    }
    const parsed = FounderJudgmentSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid founder judgment.' });
      return;
    }

    const { actionType, reason, revisedBudget, revisedTimeline, expectedVersionHash } = parsed.data;
    if (actionType === 'override' && (!reason || !reason.trim())) {
      res.status(400).json({ error: 'An explicit reason is required to override a failed acceptance gate.' });
      return;
    }

    const workspaceId = req.workspaceId!;
    const actorName = req.auth!.founderName;
    const idempotencyKey =
      typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'].trim() : undefined;

    const currentDecision = dbInstance
      .getDb()
      .decisions.find((item) => item.id === id && item.workspaceId === workspaceId);
    if (!currentDecision) {
      res.status(404).json({ error: 'Decision not found.' });
      return;
    }

    if (!expectedVersionHash) {
      res.status(400).json({ error: 'Current decision version required for judgment.' });
      return;
    }
    {
      const actualHash = computeDecisionVersionHash(currentDecision);
      if (idempotencyKey) {
        const prior = dbInstance.getDb().auditEvents.find(a => a.workspaceId === workspaceId &&
          a.action === 'FOUNDER_JUDGMENT_RECORDED' && a.idempotencyKey === idempotencyKey);
        if (prior) {
          if (prior.responseSnapshot?.versionHash === actualHash && prior.responseSnapshot?.decisionId === id &&
              prior.responseSnapshot?.actionType === actionType && currentDecision.judgmentRecord?.reviewedHash === expectedVersionHash) {
            res.json({ ...prior.responseSnapshot, idempotentReplay: true });
          } else {
            res.status(409).json({ error: 'Judgment key already used for a different version or action.' });
          }
          return;
        }
      }
      if (actualHash !== expectedVersionHash) {
        res.status(409).json({
          error: 'STALE_VERSION_PRECONDITION: Stale approval rejected because decision state changed.',
          currentVersionHash: actualHash,
        });
        return;
      }
    }

    if (actionType === 'approve') {
      const parent = currentDecision.dependentOn;
      const criteria = currentDecision.acceptanceCriteria;
      const study=dbInstance.getDb().experiments.find(e=>e.workspaceId===workspaceId && e.study && e.linkedDecisionId===currentDecision.id);
      const blocked = (study && !hasResearchResponse(dbInstance.getDb(),study,currentDecision)) || !criteria.length || criteria.some(c => c.status !== 'PASS' || c.currentCount < c.requiredCount)
        || currentDecision.evidence.some(e => e.status === 'DISPUTED' ||
          (e.accepted && e.expiresAt && !(Date.parse(e.expiresAt) > Date.now())))
        || (parent && !dbInstance.getDb().decisions.some(d => d.workspaceId === workspaceId &&
          d.id === parent && d.status === 'APPROVED'));
      if (blocked || revisedBudget !== undefined || revisedTimeline !== undefined) {
        res.status(409).json({ error: 'Resolve open evidence, dependencies and revisions before approval.' });
        return;
      }
    }

    let snapshotHash = '';
    let nextVersionHash = '';
    let resultingStatus = '';

    dbInstance.commit((d) => {
      const dec = d.decisions.find((item) => item.id === id && item.workspaceId === workspaceId);
      if (!dec) return;

      const statusVal = actionType === 'approve' ? 'APPROVED' :
        actionType === 'defer'
          ? 'DEFERRED'
          : actionType === 'reject'
            ? 'REJECTED'
            : actionType === 'override'
              ? 'OVERRIDDEN'
              : 'NEEDS REVIEW';

      dec.status = statusVal;
      resultingStatus = statusVal;
      if (revisedBudget !== undefined) dec.budget = revisedBudget;
      if (revisedTimeline) dec.timeline = revisedTimeline;
      dec.lastUpdated = new Date().toISOString().replace('T', ' ').substring(0, 16) + ' UTC';
      dec.judgmentRecord = {
        reviewedHash: expectedVersionHash,
        judgmentId: crypto.randomUUID(),
        action: actionType === 'approve' ? 'Commitment approved' :
          actionType === 'defer'
            ? 'Deferred until revalidated'
            : actionType === 'revise'
              ? 'Revised commitment parameters'
              : actionType === 'reject'
                ? 'Commitment rejected'
                : 'Accepted gate override',
        reason,
        timestamp: dec.lastUpdated,
        actor: actorName,
      };

      propagateDecisionCascade(d, dec);

      nextVersionHash = computeDecisionVersionHash(dec);
      snapshotHash = crypto
        .createHash('sha256')
        .update(`${id}:${actionType}:${nextVersionHash}:${dec.lastUpdated}`)
        .digest('hex');

      d.approvalSnapshots.push({
        id: `SNAP-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        workspaceId,
        decisionId: id,
        snapshotHash,
        actor: actorName,
        timestamp: new Date().toISOString(),
      });

      const responseBody = { success: true, actionType, decisionId: id, status: dec.status, snapshotHash, versionHash: nextVersionHash };
      d.auditEvents.unshift({
        id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        workspaceId,
        action: 'FOUNDER_JUDGMENT_RECORDED',
        meta: `${dec.judgmentRecord.action} on ${id}`,
        timestamp: new Date().toISOString(),
        actor: actorName,
        idempotencyKey,
        responseSnapshot: structuredClone(responseBody),
      });
    }, { requireCurrentRevision: true });

    broadcastSseEvent('JUDGMENT_RECORDED', { decisionId: id, actionType, status: resultingStatus }, workspaceId);
    res.json({ success: true, decisionId: id, status: resultingStatus, snapshotHash, versionHash: nextVersionHash });
  });

  app.get('/api/v1/experiments', requireAuth, (req: AuthenticatedRequest, res) => {
    const currentDb = dbInstance.getDb();
    const wsExps = currentDb.experiments.filter((e) => e.workspaceId === req.workspaceId);
    res.json(wsExps);
  });

  app.post('/api/v1/experiments', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = CreateExperimentSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid experiment payload.' });
      return;
    }

    const workspaceId = req.workspaceId!;
    const actorName = req.auth!.founderName;
    const input = parsed.data;
    const db = dbInstance.getDb();
    const linkedDec = db.decisions.find((d) => d.id === input.linkedDecisionId && d.workspaceId === workspaceId);
    if (!linkedDec) {
      res.status(404).json({ error: 'Linked decision not found in workspace.' });
      return;
    }

    const newExpId = nextNumericId('EXP-', db.experiments.filter(e => e.workspaceId === workspaceId).map((e) => e.id), 10);
    const created = {
      id: newExpId,
      workspaceId,
      title: input.title,
      status: 'AWAITING APPROVAL' as const,
      subtitle: `Linked: ${input.linkedDecisionId} · ${input.linkedCriterionId}`,
      linkedDecisionId: input.linkedDecisionId,
      linkedCriterionId: input.linkedCriterionId,
      description: input.description,
      method: input.method,
      budgetCap: input.budgetCap,
      duration: input.duration,
      responsesCurrent: 0,
      responsesTarget: input.responsesTarget,
      successCriteria: input.successCriteria,
      channels: [
        { label: 'Public AI-guided web interview', status: 'SUPPORTED' as const },
        { label: 'Automated WhatsApp outreach', status: 'NOT CONNECTED' as const },
        { label: 'Stripe pilot deposit link', status: 'UNAVAILABLE' as const },
      ],
      shareUrl: '',
    };

    dbInstance.commit((d) => {
      d.experiments.unshift(created);
      d.auditEvents.unshift({
        id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        workspaceId,
        action: 'EXPERIMENT_DRAFTED',
        meta: `Drafted ${newExpId} for ${input.linkedDecisionId} (${input.linkedCriterionId}) — awaiting founder approval`,
        timestamp: new Date().toISOString(),
        actor: actorName,
      });
    });

    broadcastSseEvent('EXPERIMENT_DRAFTED', { experimentId: newExpId }, workspaceId);
    res.status(201).json(created);
  });

  app.get('/api/v1/audit', requireAuth, (req: AuthenticatedRequest, res) => {
    const currentDb = dbInstance.getDb();
    const wsAudits = currentDb.auditEvents.filter((a) => a.workspaceId === req.workspaceId);
    res.json(wsAudits);
  });

  app.get('/api/v1/audit/verify', requireAuth, (req: AuthenticatedRequest, res) => {
    const currentDb = dbInstance.getDb();
    const workspaceId = req.workspaceId!;
    const verification = verifyAuditChain(currentDb.auditEvents, workspaceId, currentDb.auditChainAnchors);
    const head = currentDb.auditEvents.find((a) => a.workspaceId === workspaceId);
    res.json({
      workspaceId,
      ...verification,
      headEntryHash: head?.entryHash ?? null,
      headSeq: head?.seq ?? 0,
    });
  });

  app.post('/api/v1/research', requireAuth, rateLimit('research', 6), (req: AuthenticatedRequest, res) => {
    const parsed = objectiveSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Provide a 12–600 character business objective.' });
    const workspaceId = req.workspaceId!;
    if (
      req.auth?.role !== 'founder' ||
      req.auth.demoMode ||
      workspaceId === judge.workspaceId ||
      req.auth.email.endsWith('@guest.founderops.invalid')
    )
      return res.status(403).json({ error: 'Use a private founder account for external research.' });
    if (!getGeminiClient()) return res.status(503).json({ error: 'Research blocked — Gemini is not configured.' });
    const { objective } = parsed.data;
    const key = 'research-' + hash(objective);
    const db = dbInstance.getDb();
    const existing = db.experiments.find((e) => e.workspaceId === workspaceId && e.study?.objective === objective);
    if (existing) return res.json({ id: existing.study!.jobId });
    const pending = db.jobs.find(
      (j) => j.workspaceId === workspaceId && j.jobType === 'RESEARCH' && ['PENDING', 'RUNNING'].includes(j.status),
    );
    if (pending) {
      if (pending.idempotencyKey === key) return res.json({ id: pending.id });
      return res.status(409).json({ error: 'A research run is already active.' });
    }
    const { job } = dbInstance.enqueueJob({
      workspaceId,
      jobType: 'RESEARCH',
      payload: { objective, stage: 'Planning' },
      idempotencyKey: key,
      maxAttempts: 2,
    });
    res.status(202).json({ id: job.id });
  });

  app.post('/api/v1/research/:id/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
    const job = dbInstance
      .getDb()
      .jobs.find((j) => j.workspaceId === req.workspaceId && j.jobType === 'RESEARCH' && j.id === req.params.id);
    if (!job) return res.sendStatus(404);
    if (!['RUNNING', 'PENDING'].includes(job.status)) return res.sendStatus(409);
    dbInstance.commit(
      (db) => {
        const target = db.jobs.find((j) => j.workspaceId === req.workspaceId && j.id === job.id)!;
        target.status = 'FAILED';
        target.error = 'Cancelled by founder';
        target.payload = { stage: 'Cancelled', objective: target.payload.objective };
        delete target.leaseExpiresAt;
        delete target.idempotencyKey;
      },
      { requireCurrentRevision: true },
    );
    res.json({ cancelled: true });
  });

  app.post(
    '/api/v1/research/:id/authorize',
    requireAuth,
    rateLimit('outreach', 10),
    (req: AuthenticatedRequest, res) => {
      const parsed = outreachSchema.safeParse(req.body);
      if (!parsed.success || req.auth?.role !== 'founder') return res.sendStatus(403);
      const db = dbInstance.getDb();
      const exp = db.experiments.find((e) => e.workspaceId === req.workspaceId && e.id === req.params.id && e.study);
      if (!exp) return res.sendStatus(404);
      const decision = db.decisions.find((d) => d.workspaceId === req.workspaceId && d.id === exp.linkedDecisionId);
      const { version, token } = parsed.data;
      const session = db.interviewSessions[token];
      if (
        !decision ||
        computeDecisionVersionHash(decision) !== version ||
        exp.study!.launchVersion !== version ||
        exp.status !== 'RUNNING' ||
        !exp.approvedBy ||
        exp.activeToken !== token ||
        session?.workspaceId !== req.workspaceId ||
        session.experimentId !== exp.id ||
        session.status !== 'PENDING' || session.responses.length > 0 ||
        Date.parse(session.expiresAt) <= Date.now()
      )
        return res.sendStatus(409);
      if (!exp.study!.authorized) {
        const actor = req.auth.userId,
          at = new Date().toISOString();
        dbInstance.commit(
          (data) => {
            const target = data.experiments.find((e) => e.workspaceId === req.workspaceId && e.id === exp.id)!;
            target.study!.authorized = { actor, at, version };
            data.auditEvents.unshift({
              workspaceId: target.workspaceId,
              id: crypto.randomUUID(),
              timestamp: at,
              actor,
              action: 'OUTREACH_AUTHORIZED',
              meta: target.id + ' · ' + version + ' · delivery blocked, email unavailable',
            });
          },
          { requireCurrentRevision: true },
        );
      }
      res.json({ authorized: true, delivery: 'BLOCKED', reason: 'No email integration' });
    },
  );

  app.get('/api/v1/research', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = dbInstance.getDb();
    const jobs = db.jobs
      .filter((j) => j.workspaceId === req.workspaceId && j.jobType === 'RESEARCH' && j.status !== 'COMPLETED')
      .slice(-4)
      .reverse()
      .map((j) => ({
        id: j.id,
        objective: j.payload.objective,
        status: j.status,
        stage: j.payload.stage,
        error: j.error,
      }));
    const studies = db.experiments
      .filter((e) => e.workspaceId === req.workspaceId && e.study)
      .map((e) => {
        const d = db.decisions.find((d) => d.workspaceId === req.workspaceId && d.id === e.linkedDecisionId)!;
        const supported = hasResearchResponse(db, e, d);
        const version = computeDecisionVersionHash(d);
        const session = e.activeToken ? db.interviewSessions[e.activeToken] : undefined;
        const stale = e.study!.launchVersion !== version;
        const renewable = canRenewStudy(session, stale, supported);
        const canAuthorize = !!session && !stale && !renewable && session.status === 'PENDING' &&
          e.status === 'RUNNING' && !session.responses.length;
        const authorized = canAuthorize && e.study!.authorized?.version === version ? e.study!.authorized : undefined;
        const recommendation =
          d.status === 'APPROVED'
            ? 'Monitoring approved decision'
            : d.status === 'REVALIDATION'
              ? 'Revalidate withdrawn or changed evidence'
              : !session || renewable ? 'Review the experiment and launch a fresh interview'
              : !e.responsesCurrent
                ? 'Awaiting participant evidence'
                : supported &&
                    d.acceptanceCriteria.every((c) => c.status === 'PASS') &&
                    !d.evidence.some((item) => item.status === 'DISPUTED')
                  ? 'Review supporting interview and decide'
                  : 'Insufficient or conflicting evidence — investigate before approval';
        return {
          study: { ...e.study!, authorized },
          canAuthorize,
          id: e.id,
          status: e.status,
          decisionId: d.id,
          version,
          decisionStatus: d.status,
          shareUrl: authorized ? e.shareUrl : '',
          token: e.activeToken,
          renewable,
          responses: e.responsesCurrent,
          recommendation,
          delivery: 'BLOCKED',
        };
      });
    res.json({ jobs, studies });
  });

  app.get('/api/v1/jobs', requireAuth, (req: AuthenticatedRequest, res) => {
    const currentDb = dbInstance.getDb();
    const wsJobs = currentDb.jobs.filter((j) => j.workspaceId === req.workspaceId);
    res.json(wsJobs.map(j=>j.jobType==='RESEARCH'?{...j,payload:{stage:j.payload.stage,objective:j.payload.objective}}:j));
  });

  app.get('/api/v1/monitor/graph', requireAuth, (req: AuthenticatedRequest, res) => {
    const versionParam = typeof req.query.version === 'string' ? req.query.version : 'v1.3';
    const workspaceId = req.workspaceId!;
    try {
      const graph = computeDependencyGraph(versionParam, Date.now(), workspaceId);
      const persistedSnapshots = graph.snapshots;
      res.json({ ...graph, persistedSnapshots });
    } catch (err: unknown) {
      res.status(409).json({
        error: err instanceof Error ? err.message : 'Dependency graph contains an invalid cycle.',
      });
    }
  });

  // Mechanism 7 (Time-Traveler): Non-Destructive Pre-Commitment What-If Regression Simulation
  app.post('/api/v1/monitor/simulate', requireAuth, (req: AuthenticatedRequest, res) => {
    const parsed = SimulateRegressionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid simulation payload.' });
      return;
    }
    const nowMs = parsed.data.nowIso ? new Date(parsed.data.nowIso).getTime() : Date.now();
    if (Number.isNaN(nowMs)) {
      res.status(400).json({ error: 'Invalid nowIso timestamp.' });
      return;
    }
    const simulation = simulatePreCommitmentRegression(req.workspaceId!, parsed.data.mutations, nowMs);
    res.json(simulation);
  });

  // Autonomous Monitoring & Evidence Expiry Sweeper (triggers regression without manual recalculation)
  app.post('/api/v1/monitor/sweep', requireAuth, (req: AuthenticatedRequest, res) => {
    // Future timestamps belong to non-persisting simulation only.
    const result = runAutonomousExpiryMonitor(req.workspaceId!);
    if (result.reopenedDecisions.length > 0) {
      broadcastSseEvent('AUTONOMOUS_EXPIRY_REGRESSION', { ...result }, req.workspaceId!);
    }
    res.json(result);
  });

  // Mechanism 5 (DocSync): Targeted Human Disagreement Queue & Adjudication
  app.get('/api/v1/disagreements', requireAuth, (req: AuthenticatedRequest, res) => {
    const items = buildHumanDisagreementQueue(req.workspaceId!);
    res.json({ count: items.length, items });
  });

  app.post('/api/v1/disagreements/:decisionId/:evidenceId/resolve', requireAuth, (req: AuthenticatedRequest, res) => {
    const { decisionId, evidenceId } = req.params;
    const parsed = ResolveDisagreementSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid disagreement resolution payload.' });
      return;
    }

    const { resolution, reason, expectedVersionHash } = parsed.data;
    const workspaceId = req.workspaceId!;
    const actorName = req.auth!.founderName;

    const currentDecision = dbInstance
      .getDb()
      .decisions.find((item) => item.id === decisionId && item.workspaceId === workspaceId);
    if (!currentDecision) {
      res.status(404).json({ error: 'Decision not found.' });
      return;
    }
    if (!currentDecision.evidence.some((e) => e.id === evidenceId)) {
      res.status(404).json({ error: `Evidence ${evidenceId} not found on ${decisionId}.` });
      return;
    }

    if (expectedVersionHash) {
      const actualHash = computeDecisionVersionHash(currentDecision);
      if (actualHash !== expectedVersionHash) {
        res.status(409).json({
          error: 'STALE_VERSION_PRECONDITION: Decision state changed before disagreement adjudication.',
          currentVersionHash: actualHash,
        });
        return;
      }
    }

    let nextHash = '';
    let nextDecisionStatus = currentDecision.status;
    dbInstance.commit((d) => {
      const dec = d.decisions.find((item) => item.id === decisionId && item.workspaceId === workspaceId);
      if (!dec) return;
      const ev = dec.evidence.find((item) => item.id === evidenceId);
      if (!ev) return;

      const wasActive = ev.status === 'VERIFIED' && ev.accepted;
      if (resolution === 'CONFIRM_SUPPORTING') {
        ev.status = 'VERIFIED';
        ev.accepted = true;
        ev.challengeNote = undefined;
      } else if (resolution === 'CONFIRM_CONTRADICTORY') {
        ev.status = 'WITHDRAWN';
        ev.accepted = false;
        ev.challengeNote = `Human adjudicated CONTRADICTORY: ${reason}`;
      } else {
        ev.status = 'DISPUTED';
        ev.accepted = false;
        ev.challengeNote = `Human retained AMBIGUOUS: ${reason}`;
      }
      ev.versionHash = crypto.createHash('sha256').update(`${ev.id}:${ev.status}:${reason}:${ev.quote}`).digest('hex');

      const isNowActive = ev.status === 'VERIFIED' && ev.accepted;
      applyEvidenceDeltaAndCascade(d, dec, ev.affects, wasActive, isNowActive);
      if (resolution === 'CONFIRM_CONTRADICTORY') escalateContradiction(d, dec, ev.affects);
      nextHash = computeDecisionVersionHash(dec);
      nextDecisionStatus = dec.status;

      d.auditEvents.unshift({
        id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        workspaceId,
        action: 'DISAGREEMENT_RESOLVED',
        meta: `Adjudicated ${evidenceId} on ${decisionId} as ${resolution}: ${reason.slice(0, 120)}`,
        timestamp: new Date().toISOString(),
        actor: actorName,
      });
    });

    broadcastSseEvent('DISAGREEMENT_RESOLVED', { decisionId, evidenceId, resolution }, workspaceId);
    res.json({
      success: true,
      decisionId,
      evidenceId,
      resolution,
      decisionStatus: nextDecisionStatus,
      versionHash: nextHash,
    });
  });

  // Protected SSE Event Stream Endpoint (Bearer Header or ?token=)
  app.get('/api/v1/events', requireAuth, (req: AuthenticatedRequest, res) => {
    const workspaceId = req.workspaceId!;
    const queryWs = typeof req.query.workspaceId === 'string' ? req.query.workspaceId.trim() : undefined;
    if (queryWs && queryWs !== workspaceId) {
      res.status(403).json({ error: 'Forbidden: Cross-workspace SSE subscription rejected.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const clientId = `client-${Date.now()}-${Math.random()}`;
    const { sid, exp } = req.auth!;
    const expiry = setTimeout(() => res.end(), Math.max(0, exp - Date.now()));
    expiry.unref();
    const newClient = { id: clientId, workspaceId, sid: sid!, exp, res };
    sseClients.push(newClient);

    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', clientId, timestamp: new Date().toISOString() })}\n\n`);

    req.on('close', () => {
      clearTimeout(expiry);
      sseClients = sseClients.filter((c) => c.id !== clientId);
    });
  });

  // Decision Extraction via gemini-3.5-flash-lite (Strict Output Validation)
  app.post('/api/v1/decisions/extract', requireAuth, rateLimit('extract'), async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = ExtractDecisionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
        return;
      }
      const { action, budget, timeline, expectedOutcome } = parsed.data;

      if (!await allowAI(req.workspaceId!, res)) return;
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const prompt = [
        `Proposed business action: ${action}`,
        `Proposed budget: ${budget}`,
        `Timeline: ${timeline}`,
        `Expected outcome: ${expectedOutcome || 'Unspecified'}`,
      ].join('\n');

      const t0 = Date.now();
      const interaction = await Promise.race([
        ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction:
            'You are FounderOps Decision Analyst. Given a proposed founder business commitment, extract 3 testable deterministic acceptance criteria and 2 falsifiable key assumptions, plus 1 concise recommended validation experiment. Each threshold is a count of independent supporting observations from 1 to 1000. Never use a money amount, percentage or zero as the threshold. Keep missingInfoPrompt under 400 characters.',
          input: prompt,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                shortTitle: { type: 'string' },
                commitmentSummary: { type: 'string' },
                acceptanceCriteria: {
                  type: 'array', minItems: 3, maxItems: 3,
                  items: {
                    type: 'object',
                    properties: {
                      statement: { type: 'string' },
                      requiredThreshold: { type: 'integer', minimum: 1, maximum: 1000 },
                      unitLabel: { type: 'string' },
                    },
                    required: ['statement', 'requiredThreshold', 'unitLabel'],
                  },
                },
                assumptions: {
                  type: 'array', minItems: 2, maxItems: 2,
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      rationale: { type: 'string' },
                    },
                    required: ['title', 'rationale'],
                  },
                },
                missingInfoPrompt: { type: 'string' },
              },
              required: [
                'shortTitle',
                'commitmentSummary',
                'acceptanceCriteria',
                'assumptions',
                'missingInfoPrompt',
              ],
            },
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Gemini extraction timed out after 25000ms.')), 25000)
        ),
      ]);
      const latencyMs = Date.now() - t0;

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Model returned an empty response.' });
        return;
      }

      let rawJson: unknown;
      try {
        rawJson = JSON.parse(stripMarkdownJsonFences(raw));
      } catch {
        res.status(502).json({ error: 'Model returned malformed JSON.' });
        return;
      }

      const validatedOutput = ExtractedDecisionOutputSchema.safeParse(rawJson);
      if (!validatedOutput.success) {
        res.status(502).json({
          error: 'Model output failed strict schema validation.',
          issues: validatedOutput.error.issues.map((i) => i.message),
        });
        return;
      }

      broadcastSseEvent('DECISION_EXTRACTED', { shortTitle: validatedOutput.data.shortTitle }, req.workspaceId!);
      res.json({
        ...validatedOutput.data,
        _telemetry: {
          model: 'gemini-3.5-flash-lite',
          latencyMs,
          usage: (interaction as unknown as { usage?: unknown }).usage ?? null,
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to extract decision assumptions.';
      res.status(message.includes('timed out') ? 504 : 500).json({ error: message });
    }
  });

  // SSRF-Safe Evidence Ingestion & Exact-Excerpt Provenance Verification
  app.post('/api/v1/evidence/verify', requireAuth, rateLimit('evidence-verify'), async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = VerifyEvidenceSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid evidence verification request.' });
        return;
      }

      const result = await verifyEvidenceProvenance({
        excerpt: parsed.data.excerpt,
        sourceContent: parsed.data.sourceContent,
        sourceUrl: parsed.data.sourceUrl,
        allowLoopbackForTest: options?.allowLoopbackProvenanceForTest,
      });

      if (result.reason.startsWith('SSRF Prevention:')) {
        res.status(400).json({ error: result.reason, ...result });
        return;
      }

      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to verify evidence provenance.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/v1/evidence/classify', requireAuth, rateLimit('evidence-classify'), async (req: AuthenticatedRequest, res) => {
    const excerpt = req.body?.excerpt;
    const useLiveAi = req.body?.useLiveAi === true;
    if (!excerpt || typeof excerpt !== 'string') {
      res.status(400).json({ error: 'Excerpt required.' });
      return;
    }
    if (useLiveAi) {
      if (needsSemanticModel(excerpt) && !await allowAI(req.workspaceId!, res)) return;
      const hybrid = await classifyEvidenceHybrid(excerpt, { useLiveAi: true });
      res.json(hybrid);
      return;
    }
    const result = classifyEvidenceText(excerpt);
    res.json({
      ...result,
      source: 'deterministic',
      aiCalls: 0,
      tokens: { input: 0, output: 0, total: 0 },
    });
  });

  // Experiment Launch with Version-Bound Founder Approval & Dynamic Share URL
  app.post('/api/v1/experiments/:id/launch', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.auth?.role !== 'founder') {
      res.status(403).json({ error: 'Founder approval required.' });
      return;
    }
    const expId = req.params.id;
    const parsed = LaunchExperimentSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error:
          parsed.error.issues[0]?.message ||
          'Version-bound founder approval signature and snapshot version are required.',
      });
      return;
    }

    const { snapshotVersion, expectedDecisionVersionHash } = parsed.data;
    const workspaceId = req.workspaceId!;
    const approvedActor = req.auth!.founderName;
    const idempotencyKey =
      typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'].trim() : undefined;

    if (idempotencyKey) {
      const prior = dbInstance
        .getDb()
        .auditEvents.find((a) => a.workspaceId === workspaceId && a.action === 'EXPERIMENT_LAUNCHED' && a.idempotencyKey === idempotencyKey);
      if (prior?.responseSnapshot) {
        res.status(200).json({ ...prior.responseSnapshot, idempotentReplay: true });
        return;
      }
    }

    const currentDb = dbInstance.getDb();
    const exp = currentDb.experiments.find((e) => e.id === expId && e.workspaceId === workspaceId);
    if (!exp) {
      res.status(404).json({ error: 'Experiment not found.' });
      return;
    }

    const linkedDec = currentDb.decisions.find(
      (d) => d.id === exp.linkedDecisionId && d.workspaceId === workspaceId
    );
    if (!linkedDec) {
      res.status(404).json({ error: 'Linked decision not found.' });
      return;
    }
    if (exp.study && exp.activeToken) {
      const prior=currentDb.interviewSessions[exp.activeToken];
      if (!canRenewStudy(prior, exp.study.launchVersion !== computeDecisionVersionHash(linkedDec),
          hasResearchResponse(currentDb, exp, linkedDec)))
        return res.status(409).json({error:'This study already has an interview link.'});
    }
    const actualHash = computeDecisionVersionHash(linkedDec);
    if (snapshotVersion !== actualHash || (expectedDecisionVersionHash && expectedDecisionVersionHash !== actualHash)) {
      res.status(409).json({
        error: 'STALE_VERSION_PRECONDITION: Linked decision changed before experiment launch.',
        currentVersionHash: actualHash,
      });
      return;
    }

    const session = buildInterviewSession(expId, workspaceId);
    const token = session.token;
    const origin = resolvePublicOrigin(req);
    const shareUrl = `${origin}/i/${token}`;
    const responseBody = {
      success: true,
      interviewToken: token,
      shareUrl,
      approvedBy: approvedActor,
    };

    dbInstance.commit((d) => {
      d.interviewSessions[token] = session;
      const target = d.experiments.find((e) => e.id === expId && e.workspaceId === workspaceId);
      if (target) {
        if (target.study && target.activeToken) {
          const prior = d.interviewSessions[target.activeToken];
          if (prior?.workspaceId === workspaceId && prior.experimentId === expId) {
            if (prior.status === 'COMPLETED') {
              // Preserve the prior consent record and withdrawal right, but retire its counter.
              prior.countedInExperiment = false;
              target.responsesCurrent = 0;
            } else if (prior.status !== 'WITHDRAWN') {
              prior.expiresAt = new Date(Date.now() - 1).toISOString();
            }
          }
        }
        target.status = 'RUNNING';
        target.approvedBy = approvedActor;
        target.shareUrl = shareUrl;
        target.activeToken = token;
        if (target.study) {
          target.study.launchVersion = snapshotVersion;
          delete target.study.authorized;
        }
      }
      d.approvalSnapshots.push({
        id: `SNAP-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        workspaceId,
        decisionId: exp.linkedDecisionId,
        snapshotHash: snapshotVersion,
        actor: approvedActor,
        timestamp: new Date().toISOString(),
      });
      d.auditEvents.unshift({
        id: `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        workspaceId,
        action: 'EXPERIMENT_LAUNCHED',
        meta: `Launched ${expId} under version ${snapshotVersion} by ${approvedActor}`,
        timestamp: new Date().toISOString(),
        actor: approvedActor,
        idempotencyKey,
        responseSnapshot: structuredClone(responseBody),
      });
    }, { requireCurrentRevision: true });

    broadcastSseEvent('EXPERIMENT_LAUNCHED', { experimentId: expId, shareUrl }, workspaceId);
    res.json(responseBody);
  });

  // ---------------------------------------------------------------------------
  // Public Interview Session Endpoints (Approval-Gated, Zero Internal Leakage)
  // ---------------------------------------------------------------------------
  app.get('/api/v1/public/interviews/:token', rateLimit('public-interview'), (req, res) => {
    const token = req.params.token;
    const authCheck = getAuthorizedPublicSession(token);
    if (!authCheck.ok) {
      res.status(authCheck.statusCode).json({ error: authCheck.error });
      return;
    }
    const { session } = authCheck;
    const exp = dbInstance
      .getDb()
      .experiments.find((e) => e.id === session.experimentId && e.workspaceId === session.workspaceId);
    const neutralStudyTitle =
      session.workspaceId === 'ws-dental-demo-01' && exp?.id === 'EXP-05'
        ? 'Clinic Workflow Research'
        : 'Customer Workflow Validation Study';
    // Strict participant privacy: never expose workspaceId, experimentId, decisionId, budgets, or founder names
    res.json({
      token: session.token,
      status: session.status,
      consentGiven: session.consentGiven,
      responseCount: session.responses.length,
      expiresAt: session.expiresAt,
      studyTitle: neutralStudyTitle,
      initialQuestion: exp?.study?.proposal.question,
    });
  });

  app.post('/api/v1/public/interviews/:token/response', rateLimit('public-interview'), async (req, res) => {
    const token = req.params.token;
    const parsed = PublicInterviewResponseSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'A response is required.' });
      return;
    }
    const { question, answer, consentGiven, step } = parsed.data;

    const authorized = getAuthorizedPublicSession(token);
    if (!authorized.ok) {
      res.status(authorized.statusCode).json({ error: authorized.error });
      return;
    }
    if (authorized.session.status !== 'COMPLETED' && authorized.session.status !== 'WITHDRAWN' &&
        (step ?? authorized.session.responses.length + 2) <= 3 &&
        (consentGiven || authorized.session.consentGiven) && !await allowAI(authorized.session.workspaceId, res)) return;
    let recordResult: ReturnType<typeof recordInterviewResponse>;
    try {
      recordResult = recordInterviewResponse(token, question, answer, consentGiven);
    } catch (err: unknown) {
      if (err instanceof DocumentSizeLimitError) {
        res.status(413).json({ error: err.message, byteLength: err.byteLength, limitBytes: err.limitBytes });
        return;
      }
      throw err;
    }
    if (!recordResult.success) {
      res.status(recordResult.statusCode ?? 400).json({ error: recordResult.error });
      return;
    }
    if (dbInstance.isMongoActive()) {
      try {
        await dbInstance.awaitDurableCommit();
      } catch (err: unknown) {
        const releaseFn = (res.locals as { releaseMutationLock?: () => void }).releaseMutationLock;
        releaseFn?.();
        if (err instanceof DocumentSizeLimitError) {
          res.status(413).json({ error: err.message, byteLength: err.byteLength, limitBytes: err.limitBytes });
          return;
        }
        res.status(503).json({
          error: 'DATABASE_WRITE_FAILED: Persistence to MongoDB Atlas failed; state rolled back.',
          detail: redactMongoSecrets(err),
        });
        return;
      }
      const releaseFn = (res.locals as { releaseMutationLock?: () => void }).releaseMutationLock;
      releaseFn?.();
    }

    const ai = getGeminiClient();
    const currentStep = typeof step === 'number' ? step : (recordResult.session?.responses.length || 1) + 1;
    const lower = answer.toLowerCase();

    let nextQuestion =
      currentStep === 2
        ? lower.includes('whatsapp') || lower.includes('manual')
          ? 'Roughly how much staff time does handling that manual workflow take each week, and what happens when steps break down?'
          : lower.includes('call') || lower.includes('phone')
            ? 'How many manual follow-ups does your team make each week, and what is the operational impact when they are missed?'
            : 'Roughly how much team time or cost does this current workflow bottleneck create each week, and where do failures occur most often?'
        : currentStep === 3
          ? 'If a lightweight tool reduced that operational bottleneck, what concrete criteria would your team need to see during a short pilot before adopting it?'
          : 'Would your team be open to participating in a bounded pilot in the next two weeks, and what specific outcome would justify committing to it?';
    let helperText = 'Adaptive follow-up derived from your previous response.';
    let adaptiveSource: 'gemini' | 'contextual' = 'contextual';

    if (ai && currentStep <= 3) {
      try {
        const interaction = await Promise.race([
          ai.interactions.create({
            model: 'gemini-3.5-flash-lite',
            system_instruction:
              'You are a neutral qualitative UX researcher conducting a brief B2B operational workflow interview. Ask ONE concise, non-leading follow-up question directly referencing the participant answer. Never pitch a product, assume a specific industry unless stated by the participant, or reveal internal metrics. Return plain text only.',
            input: `Current step: ${currentStep} of 3.\nPrevious question: ${question}\nParticipant answer: ${answer}`,
            store: false,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Gemini interview follow-up timed out')), 10000)
          ),
        ]);
        if (interaction.output_text && interaction.output_text.trim().length > 12) {
          nextQuestion = interaction.output_text.trim();
          helperText = 'AI-adapted follow-up generated from your response.';
          adaptiveSource = 'gemini';
        }
      } catch {
        // Retain contextual non-leading follow-up on transient AI failure
      }
    }

    broadcastSseEvent('INTERVIEW_RESPONSE_RECORDED', { token }, recordResult.session?.workspaceId);
    res.json({
      success: true,
      nextQuestion,
      helperText,
      adaptiveSource,
      responseCount: recordResult.session?.responses.length ?? 1,
    });
  });

  app.post('/api/v1/public/interviews/:token/abandon', rateLimit('public-interview'), (req, res) => {
    const token = req.params.token;
    const authCheck = getAuthorizedPublicSession(token);
    if (!authCheck.ok) {
      res.status(authCheck.statusCode).json({ error: authCheck.error });
      return;
    }
    const result = abandonInterviewSession(token);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    broadcastSseEvent('INTERVIEW_ABANDONED', { token }, authCheck.session.workspaceId);
    res.json({ success: true, status: 'ABANDONED' });
  });

  app.post('/api/v1/public/interviews/:token/resume', rateLimit('public-interview'), (req, res) => {
    const token = req.params.token;
    const authCheck = getAuthorizedPublicSession(token);
    if (!authCheck.ok) {
      res.status(authCheck.statusCode).json({ error: authCheck.error });
      return;
    }
    const result = resumeInterviewSession(token);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ success: true, status: result.session?.status || 'PENDING' });
  });

  app.post('/api/v1/public/interviews/:token/complete', rateLimit('public-interview'), async (req, res) => {
    const token = req.params.token;
    const parsed = PublicInterviewCompleteSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid completion payload.' });
      return;
    }
    const participantLabel =
      parsed.data.organizationName || parsed.data.participantName || parsed.data.clinicName || 'Verified Participant';

    // Check eligibility before sending any participant data to the model.
    const check = checkCompletion(token);
    if (!check.success) {
      res.status(check.statusCode).json({ error: check.error });
      return;
    }
    const answers = check.session.responses.map(r => r.answer).join(' ');
    if (needsSemanticModel(answers) && !await allowAI(check.session.workspaceId, res)) return;
    const precomputedClassification = await classifyEvidenceHybrid(answers, { useLiveAi: true });
    const study=dbInstance.getDb().experiments.find(e=>e.workspaceId===check.session.workspaceId && e.id===check.session.experimentId)?.study;
    if (study && precomputedClassification.classification==='SUPPORTING') {
      if (!await allowAI(check.session.workspaceId,res)) return;
      try {
        if (!await matchesSignal(async()=>{},study.proposal,answers)) {
          precomputedClassification.classification='AMBIGUOUS';
          precomputedClassification.reason='Insufficient explicit evidence for the proposed signal.';
        }
      } catch {
        return res.status(503).json({error:'Validation unavailable. Responses saved. Retry completion.'});
      }
    }
    const current = dbInstance.getDb().interviewSessions[token];
    if (current?.responses.map(r => r.answer).join(' ') !== answers) {
      res.status(409).json({ error: 'Interview responses changed. Retry completion.' });
      return;
    }

    let result: ReturnType<typeof completeInterviewSession>;
    try {
      result = completeInterviewSession(token, participantLabel, precomputedClassification);
    } catch (err: unknown) {
      if (err instanceof DocumentSizeLimitError) {
        res.status(413).json({ error: err.message, byteLength: err.byteLength, limitBytes: err.limitBytes });
        return;
      }
      throw err;
    }
    if (!result.success) {
      res.status(result.statusCode ?? 400).json({ error: result.error });
      return;
    }
    const sessionAfter = dbInstance.getDb().interviewSessions[token];
    broadcastSseEvent('INTERVIEW_COMPLETED', { token, evidenceId: result.evidenceId }, sessionAfter?.workspaceId);
    res.json({
      success: true,
      status: 'COMPLETED',
      evidenceId: result.evidenceId,
      classification: result.classification,
    });
  });

  app.post('/api/v1/public/interviews/:token/withdraw', rateLimit('public-interview'), (req, res) => {
    const token = req.params.token;
    const sessionBefore = dbInstance.getDb().interviewSessions[token];
    const result = withdrawParticipantSession(token);
    if (!result.success) {
      res.status(400).json({ error: result.error });
      return;
    }
    broadcastSseEvent('PARTICIPANT_WITHDRAWN', { token }, sessionBefore?.workspaceId);
    res.json({ success: true, status: 'WITHDRAWN' });
  });

  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err instanceof DocumentSizeLimitError) {
      res.status(413).json({ error: err.message, byteLength: err.byteLength, limitBytes: err.limitBytes });
      return;
    }
    const maybeHttpErr = err as { status?: number; statusCode?: number; type?: string };
    if (maybeHttpErr?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON body.' });
      return;
    }
    if (maybeHttpErr?.status === 413 || maybeHttpErr?.statusCode === 413 || maybeHttpErr?.type === 'entity.too.large') {
      res.status(413).json({ error: 'PAYLOAD_TOO_LARGE: Request body exceeds 64KB HTTP JSON limit.' });
      return;
    }
    next(err);
  });

  return app;
}
