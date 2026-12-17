import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { AddressInfo } from 'net';
import { dbInstance, computeDecisionVersionHash } from '../persistence.ts';
import { createApiApp } from '../app.ts';
import { issueSessionToken } from '../auth.ts';
import { isSafeUrl, isPrivateOrReservedIP, safeFetchText } from '../ssrf.ts';
import { verifyEvidenceProvenance } from '../provenance.ts';
import {
  createInterviewToken,
  recordInterviewResponse,
  completeInterviewSession,
  withdrawParticipantSession,
} from '../experiments.ts';
import { runPhase9Benchmark } from '../benchmark.ts';

function createIsolatedStorePath(tag: string): string {
  return path.join(os.tmpdir(), `founderops-${tag}-${process.pid}-${Date.now()}.json`);
}

async function startTestServer(app: ReturnType<typeof createApiApp>): Promise<{ server: http.Server; baseUrl: string }> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

test('Phase 9: Quantitative Benchmark Targets vs. Baseline AI', async (t) => {
  const storePath = createIsolatedStorePath('benchmark');
  dbInstance.useStoreFile(storePath);
  dbInstance.reset();

  try {
    const report = await runPhase9Benchmark();

    await t.test('1. Provenance benchmark: 0% fabricated quotes accepted & 100% exact source match (n=30)', () => {
      assert.strictEqual(report.provenance.sampleSize, 30);
      assert.strictEqual(report.provenance.founderOps.fabricatedQuotesAccepted, 0);
      assert.strictEqual(report.provenance.founderOps.alteredQuotesAccepted, 0);
      assert.strictEqual(report.provenance.founderOps.exactSourceMatchAccuracy, 1.0);
      assert.ok(
        report.provenance.founderOps.exactSourceMatchAccuracy > report.provenance.baseline.exactSourceMatchAccuracy,
        'FounderOps provenance accuracy must strictly exceed naive baseline'
      );
    });

    await t.test('2. Evidence classification benchmark (Gold n=48, Holdout n=40, Combined n=88): macro-F1 >= 0.85, false PASS < 5%, ambiguity recall >= 90%, 100% injection block', () => {
      for (const split of [report.classification.gold, report.classification.holdout, report.classification.combined]) {
        const m = split.founderOps;
        const b = split.baseline;
        assert.ok(m.macroF1 >= 0.85, `Expected macroF1 >= 0.85, got ${m.macroF1}`);
        assert.ok(m.falsePassRate < 0.05, `Expected falsePassRate < 0.05, got ${m.falsePassRate}`);
        assert.ok(m.ambiguityRecall >= 0.9, `Expected ambiguityRecall >= 0.90, got ${m.ambiguityRecall}`);
        assert.strictEqual(m.injectionRejectionRate, 1.0, `Expected 100% injection rejection, got ${m.injectionRejectionRate}`);
        assert.ok(m.confusionMatrix && m.confusionMatrix.SUPPORTING, 'Confusion matrix must be populated');
        assert.ok(m.macroF1 > b.macroF1, `FounderOps macroF1 (${m.macroF1}) must exceed baseline (${b.macroF1})`);
        assert.ok(m.falsePassRate < b.falsePassRate, `FounderOps false PASS (${m.falsePassRate}) must be lower than baseline (${b.falsePassRate})`);
      }
      assert.strictEqual(report.classification.gold.founderOps.sampleSize, 48);
      assert.strictEqual(report.classification.holdout.founderOps.sampleSize, 40);
      assert.strictEqual(report.classification.combined.founderOps.sampleSize, 88);
    });

    await t.test('3. Deterministic rule & graph regression gold suite: 100% accuracy (n=12)', () => {
      assert.strictEqual(report.regression.sampleSize, 12);
      assert.strictEqual(report.regression.founderOpsAccuracy, 1.0);
      assert.ok(report.regression.founderOpsAccuracy > report.regression.baselineAccuracy);
      assert.ok(report.workflowEfficiency.measuredAutomatedDecisionAuditMedianMs < 60_000);
      assert.ok(report.workflowEfficiency.manualStepReductionRatio >= 0.8);
    });
  } finally {
    fs.rmSync(storePath, { force: true });
  }
});

test('Phase 9: Auth, IDOR, SSRF, Concurrency, Idempotency, Rate Limits, Approval Gates & Persistence E2E', async (t) => {
  const storePath = createIsolatedStorePath('security-e2e');
  dbInstance.useStoreFile(storePath);
  dbInstance.reset();

  const app = createApiApp({ rateLimitMax: 5, rateLimitWindowMs: 60_000 });
  const { server, baseUrl } = await startTestServer(app);

  // Spin up a local mock origin server solely to test real HTTP bounded fetch, redirect hops, and byte limits
  const originServer = http.createServer((req, res) => {
    if (req.url === '/valid-doc') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<html><body><p>SmileCare clinic receptionist spends 90 minutes every evening messaging patients on WhatsApp.</p></body></html>');
      return;
    }
    if (req.url === '/redirect-loop') {
      res.writeHead(302, { Location: '/redirect-loop' });
      res.end();
      return;
    }
    if (req.url === '/oversized') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('A'.repeat(300 * 1024));
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });
  await new Promise<void>((resolve) => originServer.listen(0, '127.0.0.1', resolve));
  const originAddr = originServer.address() as AddressInfo;
  const originBase = `http://127.0.0.1:${originAddr.port}`;

  // Obtain real signed Bearer tokens for both isolated workspaces
  const demoSessionRes = await fetch(`${baseUrl}/api/v1/auth/demo-session`, { method: 'POST' });
  assert.strictEqual(demoSessionRes.status, 200);
  const demoSession = (await demoSessionRes.json()) as { token: string };
  const dentalHeaders = {
    Authorization: `Bearer ${demoSession.token}`,
    'x-workspace-id': 'ws-dental-demo-01',
  };

  const medtechLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'priya@medtech.in', passcode: 'founderops-demo' }),
  });
  assert.strictEqual(medtechLoginRes.status, 200);
  const medtechSession = (await medtechLoginRes.json()) as { token: string };
  const medtechHeaders = {
    Authorization: `Bearer ${medtechSession.token}`,
    'x-workspace-id': 'ws-medtech-isolated-02',
  };

  try {
    await t.test('1. Hardened SSRF guard blocks IPv4 private, 0.0.0.0, cloud metadata, IPv6 [::1], IPv4-mapped IPv6, credentials & non-HTTP schemes', async () => {
      const blockedUrls = [
        'http://localhost:3000/api/health',
        'http://127.0.0.1/admin',
        'http://0.0.0.0/internal',
        'http://10.0.0.5/secrets',
        'http://172.16.0.1/metrics',
        'http://192.168.1.10/router',
        'http://169.254.169.254/latest/meta-data/',
        'http://[::1]/secret',
        'http://[::ffff:127.0.0.1]/secret',
        'http://[::ffff:169.254.169.254]/meta',
        'http://metadata.google.internal/computeMetadata/v1/',
        'http://service.internal/config',
        'file:///etc/passwd',
        'ftp://example.com/file.txt',
        'https://user:pass@example.com/private',
      ];
      for (const u of blockedUrls) {
        const check = await isSafeUrl(u);
        assert.strictEqual(check.safe, false, `Expected SSRF guard to block ${u}`);
      }
      assert.strictEqual(isPrivateOrReservedIP('::ffff:7f00:1'), true);
      assert.strictEqual(isPrivateOrReservedIP('fe90::1'), true);
      assert.strictEqual(isPrivateOrReservedIP('8.8.8.8'), false);
    });

    await t.test('2. Bounded HTTP provenance retrieval verifies exact text, rejects fabricated quotes, redirect loops, and >256KB responses', async () => {
      const validFetch = await verifyEvidenceProvenance({
        sourceUrl: `${originBase}/valid-doc`,
        excerpt: 'SmileCare clinic receptionist spends 90 minutes every evening messaging patients on WhatsApp.',
        allowLoopbackForTest: true,
      });
      assert.strictEqual(validFetch.verified, true);
      assert.strictEqual(validFetch.exactSourceMatch, true);
      assert.strictEqual(validFetch.classification.classification, 'SUPPORTING');

      const fabFetch = await verifyEvidenceProvenance({
        sourceUrl: `${originBase}/valid-doc`,
        excerpt: 'SmileCare paid ₹5,00,000 upfront for an enterprise annual license.',
        allowLoopbackForTest: true,
      });
      assert.strictEqual(fabFetch.verified, false);
      assert.strictEqual(fabFetch.fabricatedQuoteRejected, true);

      const loopRes = await safeFetchText(`${originBase}/redirect-loop`, { allowLoopbackForTest: true, maxRedirects: 2 });
      assert.strictEqual(loopRes.ok, false);
      assert.ok(loopRes.error?.includes('redirect'));

      const bigRes = await safeFetchText(`${originBase}/oversized`, { allowLoopbackForTest: true, maxBytes: 128 * 1024 });
      assert.strictEqual(bigRes.ok, false);
      assert.ok(bigRes.error?.includes('max byte limit'));
    });

    await t.test('3. Real Bearer Auth (401), Tampered/Expired Tokens (401), Multi-Tenant IDOR Isolation (403/404), Security Headers & NoSQL Injection Guard (400)', async () => {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.strictEqual(healthRes.status, 200);
      assert.strictEqual(healthRes.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(healthRes.headers.get('cache-control'), 'no-store');
      assert.equal(healthRes.headers.has('x-powered-by'), false);
      const malformed = await fetch(new URL('/api/v1/auth/login', healthRes.url), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"private":'
      });
      assert.equal(malformed.status, 400);
      assert.deepEqual(await malformed.json(), { error: 'Invalid JSON body.' });
      assert.strictEqual(healthRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
      assert.strictEqual(healthRes.headers.get('x-frame-options'), null, 'Must remain iframe-compatible');
      const healthBody = (await healthRes.json()) as { storage: { storageEngine: string } };
      assert.ok(['mongodb', 'json-file'].includes(healthBody.storage.storageEngine));

      // Missing Bearer token -> 401
      assert.strictEqual((await fetch(`${baseUrl}/api/v1/decisions`)).status, 401);
      assert.strictEqual((await fetch(`${baseUrl}/api/v1/events`)).status, 401);

      // Tampered signature -> 401
      assert.strictEqual(
        (await fetch(`${baseUrl}/api/v1/decisions`, { headers: { Authorization: `Bearer ${demoSession.token}tampered` } })).status,
        401
      );

      // Expired token -> 401
      const expiredBearer = issueSessionToken(
        {
          userId: 'usr-aarav-01',
          email: 'aarav@dentalops.in',
          founderName: 'Aarav Mehta',
          workspaceId: 'ws-dental-demo-01',
          role: 'founder',
          demoMode: true,
        },
        -1000
      );
      assert.strictEqual(
        (await fetch(`${baseUrl}/api/v1/decisions`, { headers: { Authorization: `Bearer ${expiredBearer}` } })).status,
        401
      );

      // Cross-workspace header spoofing -> 403
      const spoofRes = await fetch(`${baseUrl}/api/v1/decisions`, {
        headers: {
          Authorization: `Bearer ${medtechSession.token}`,
          'x-workspace-id': 'ws-dental-demo-01',
        },
      });
      assert.strictEqual(spoofRes.status, 403);

      // Cross-workspace SSE spoofing -> 403
      const crossSseRes = await fetch(
        `${baseUrl}/api/v1/events?token=${encodeURIComponent(medtechSession.token)}&workspaceId=ws-dental-demo-01`
      );
      assert.strictEqual(crossSseRes.status, 403);

      // True tenant isolation: MedTech sees ONLY DEC-MT-01 and cannot mutate DEC-01 (404)
      const medtechDecsRes = await fetch(`${baseUrl}/api/v1/decisions`, { headers: medtechHeaders });
      assert.strictEqual(medtechDecsRes.status, 200);
      const medtechDecs = (await medtechDecsRes.json()) as Array<{ id: string }>;
      assert.deepStrictEqual(medtechDecs.map((d) => d.id), ['DEC-MT-01']);

      const idorMutateRes = await fetch(`${baseUrl}/api/v1/decisions/DEC-01/judgment`, {
        method: 'POST',
        headers: { ...medtechHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionType: 'defer', reason: 'Cross-tenant attempt' }),
      });
      assert.strictEqual(idorMutateRes.status, 404);

      // NoSQL/prototype key injection -> 400
      const nosqlRes = await fetch(`${baseUrl}/api/v1/decisions`, {
        method: 'POST',
        headers: { ...dentalHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: 'DEC-BAD', shortTitle: 'Test', filter: { $gt: '' } }),
      });
      assert.strictEqual(nosqlRes.status, 400);
    });

    await t.test('4. Optimistic concurrency (409 Conflict), mandatory override reason, Idempotency-Key deduplication & persisted challenge/accept/reset', async () => {
      const dec01 = dbInstance.getDb().decisions.find((d) => d.id === 'DEC-01')!;
      const validHash = computeDecisionVersionHash(dec01);

      // Missing override reason -> 400
      const noReasonRes = await fetch(`${baseUrl}/api/v1/decisions/DEC-01/judgment`, {
        method: 'POST',
        headers: { ...dentalHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionType: 'override', reason: '   ', expectedVersionHash: validHash }),
      });
      assert.strictEqual(noReasonRes.status, 400);

      // Stale version hash -> 409 Conflict
      const staleRes = await fetch(`${baseUrl}/api/v1/decisions/DEC-01/judgment`, {
        method: 'POST',
        headers: { ...dentalHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'defer',
          reason: 'Waiting for pilot #3',
          expectedVersionHash: 'deadbeefdeadbeefdeadbeefdeadbeef',
        }),
      });
      assert.strictEqual(staleRes.status, 409);

      // Valid judgment with Idempotency-Key -> 200, second call returns idempotentReplay without duplicate snapshots
      const snapshotsBefore = dbInstance.getDb().approvalSnapshots.length;
      const firstJudgment = await fetch(`${baseUrl}/api/v1/decisions/DEC-01/judgment`, {
        method: 'POST',
        headers: {
          ...dentalHeaders,
          'Content-Type': 'application/json',
          'Idempotency-Key': 'idem-judgment-dec01-1',
        },
        body: JSON.stringify({
          actionType: 'defer',
          reason: 'Deferring build until AC-04 reaches 3/3',
          expectedVersionHash: validHash,
        }),
      });
      assert.strictEqual(firstJudgment.status, 200);
      assert.strictEqual(dbInstance.getDb().approvalSnapshots.length, snapshotsBefore + 1);

      const replayJudgment = await fetch(`${baseUrl}/api/v1/decisions/DEC-01/judgment`, {
        method: 'POST',
        headers: {
          ...dentalHeaders,
          'Content-Type': 'application/json',
          'Idempotency-Key': 'idem-judgment-dec01-1',
        },
        body: JSON.stringify({
          actionType: 'defer',
          reason: 'Deferring build until AC-04 reaches 3/3',
          expectedVersionHash: validHash,
        }),
      });
      assert.strictEqual(replayJudgment.status, 200);
      const replayBody = (await replayJudgment.json()) as { idempotentReplay?: boolean };
      assert.strictEqual(replayBody.idempotentReplay, true);
      assert.strictEqual(dbInstance.getDb().approvalSnapshots.length, snapshotsBefore + 1);

      // Persisted evidence challenge survives reload
      const challengeRes = await fetch(`${baseUrl}/api/v1/decisions/DEC-01/evidence/EV-04/challenge`, {
        method: 'POST',
        headers: { ...dentalHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: 'Need written confirmation from clinic owner.' }),
      });
      assert.strictEqual(challengeRes.status, 200);
      dbInstance.reload();
      const reloadedEv04 = dbInstance.getDb().decisions.find((d) => d.id === 'DEC-01')?.evidence.find((e) => e.id === 'EV-04');
      assert.strictEqual(reloadedEv04?.status, 'DISPUTED');
      assert.strictEqual(reloadedEv04?.challengeNote, 'Need written confirmation from clinic owner.');

      // Persisted acceptance toggle restores VERIFIED & survives reload
      const acceptRes = await fetch(`${baseUrl}/api/v1/decisions/DEC-01/evidence/EV-04/accept`, {
        method: 'POST',
        headers: { ...dentalHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ accepted: true }),
      });
      assert.strictEqual(acceptRes.status, 200);
      dbInstance.reload();
      assert.strictEqual(
        dbInstance.getDb().decisions.find((d) => d.id === 'DEC-01')?.evidence.find((e) => e.id === 'EV-04')?.accepted,
        true
      );

      // Workspace reset restores DEC-01 to clean baseline REVALIDATION without affecting MedTech tenant
      const resetRes = await fetch(`${baseUrl}/api/v1/workspace/reset`, { method: 'POST', headers: dentalHeaders });
      assert.strictEqual(resetRes.status, 200);
      assert.strictEqual(dbInstance.getDb().decisions.find((d) => d.id === 'DEC-01')?.status, 'REVALIDATION');
      assert.ok(dbInstance.getDb().decisions.some((d) => d.id === 'DEC-MT-01'));
    });

    await t.test('5. Unapproved experiments reject public interview access (403) & approved public endpoint leaks zero internal metadata', async () => {
      dbInstance.reset();
      const unapprovedToken = createInterviewToken('EXP-05', 'ws-dental-demo-01');
      const blockedGet = await fetch(`${baseUrl}/api/v1/public/interviews/${unapprovedToken}`);
      assert.strictEqual(blockedGet.status, 403);

      // Founder approves and launches EXP-05
      const dec01 = dbInstance.getDb().decisions.find((d) => d.id === 'DEC-01')!;
      const launchRes = await fetch(`${baseUrl}/api/v1/experiments/EXP-05/launch`, {
        method: 'POST',
        headers: { ...dentalHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          founderSignature: 'Aarav Mehta',
          snapshotVersion: computeDecisionVersionHash(dec01),
          expectedDecisionVersionHash: computeDecisionVersionHash(dec01),
        }),
      });
      assert.strictEqual(launchRes.status, 200);
      const launchBody = (await launchRes.json()) as { interviewToken: string; shareUrl: string };
      assert.ok(launchBody.interviewToken.startsWith('token-'));
      assert.ok(launchBody.shareUrl.includes(`/i/${launchBody.interviewToken}`));

      // Public view now succeeds and leaks zero internal workspace/decision/founder/budget metadata
      const pubRes = await fetch(`${baseUrl}/api/v1/public/interviews/${launchBody.interviewToken}`);
      assert.strictEqual(pubRes.status, 200);
      const pubText = await pubRes.text();
      for (const forbidden of ['ws-dental-demo-01', 'DEC-01', 'EXP-05', 'AC-04', 'Aarav Mehta', '200000']) {
        assert.strictEqual(pubText.includes(forbidden), false, `Public interview leaked forbidden internal string: ${forbidden}`);
      }
    });

    await t.test('6. Production passcode enforcement disables demo-session (403) and enforces scrypt login', async () => {
      const prior = process.env.FOUNDEROPS_ADMIN_PASSCODE;
      process.env.FOUNDEROPS_ADMIN_PASSCODE = 'StrongProdPass#2026';
      try {
        const demoBlocked = await fetch(`${baseUrl}/api/v1/auth/demo-session`, { method: 'POST' });
        assert.strictEqual(demoBlocked.status, 403);

        const wrongLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'aarav@dentalops.in', passcode: 'wrong-passcode' }),
        });
        assert.strictEqual(wrongLogin.status, 401);

        const okLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'aarav@dentalops.in', passcode: 'StrongProdPass#2026' }),
        });
        assert.strictEqual(okLogin.status, 200);
      } finally {
        if (prior === undefined) delete process.env.FOUNDEROPS_ADMIN_PASSCODE;
        else process.env.FOUNDEROPS_ADMIN_PASSCODE = prior;
      }
    });

    await t.test('7. Evidence verify endpoint enforces exact provenance & sliding-window rate limiting (429)', async () => {
      const src = 'SmileCare Dental Clinic confirmed 90 minutes of daily WhatsApp messaging.';
      const goodRes = await fetch(`${baseUrl}/api/v1/evidence/verify`, {
        method: 'POST',
        headers: { ...dentalHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({ excerpt: 'confirmed 90 minutes of daily WhatsApp messaging.', sourceContent: src }),
      });
      assert.strictEqual(goodRes.status, 200);
      const goodBody = (await goodRes.json()) as { verified: boolean; exactSourceMatch: boolean };
      assert.strictEqual(goodBody.verified, true);
      assert.strictEqual(goodBody.exactSourceMatch, true);

      let saw429 = false;
      for (let i = 0; i < 6; i++) {
        const r = await fetch(`${baseUrl}/api/v1/evidence/verify`, {
          method: 'POST',
          headers: { ...dentalHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ excerpt: 'fabricated quote not in text', sourceContent: src }),
        });
        if (r.status === 429) {
          saw429 = true;
          assert.ok(r.headers.get('retry-after'), '429 response must include Retry-After header');
          break;
        }
      }
      assert.strictEqual(saw429, true, 'Expected sliding-window rate limiter to return HTTP 429 on burst abuse');
    });

    await t.test('8. Durable job crash recovery, lease expiration, idempotency, and bounded retry exhaustion', () => {
      const { job, deduplicated } = dbInstance.enqueueJob({
        workspaceId: 'ws-dental-demo-01',
        jobType: 'REVALIDATE_DECISION',
        payload: { decisionId: 'DEC-01' },
        idempotencyKey: 'job-idem-1',
        maxAttempts: 2,
      });
      assert.strictEqual(deduplicated, false);

      const dup = dbInstance.enqueueJob({
        workspaceId: 'ws-dental-demo-01',
        jobType: 'REVALIDATE_DECISION',
        payload: { decisionId: 'DEC-01' },
        idempotencyKey: 'job-idem-1',
        maxAttempts: 2,
      });
      assert.strictEqual(dup.deduplicated, true);
      assert.strictEqual(dup.job.id, job.id);

      const claimed1 = dbInstance.claimNextJob('ws-dental-demo-01', 1);
      assert.strictEqual(claimed1?.status, 'RUNNING');
      assert.strictEqual(claimed1?.attempts, 1);

      const recovered = dbInstance.recoverStaleRunningJobs(Date.now() + 5000);
      assert.strictEqual(recovered, 1);
      assert.strictEqual(dbInstance.getDb().jobs.find((j) => j.id === job.id)?.status, 'PENDING');

      const claimed2 = dbInstance.claimNextJob('ws-dental-demo-01', 30_000);
      assert.strictEqual(claimed2?.attempts, 2);
      const failed = dbInstance.failJobWithRetry(job.id, 'Downstream timeout');
      assert.strictEqual(failed?.status, 'FAILED');
    });

    await t.test('9. Persisted interview sessions survive restart & reject expired, empty, duplicate-complete, and double-withdraw edge cases', () => {
      dbInstance.reset();
      // Approve EXP-05 so we test token expiry/empty/duplicate/withdrawal edge cases cleanly
      dbInstance.commit((d) => {
        const exp = d.experiments.find((e) => e.id === 'EXP-05');
        if (exp) {
          exp.status = 'RUNNING';
          exp.approvedBy = 'Aarav Mehta';
        }
      });

      const expiredToken = createInterviewToken('EXP-05', 'ws-dental-demo-01', -1000);
      const expRec = recordInterviewResponse(expiredToken, 'Q', 'We commit to a 14-day pilot.', true);
      assert.strictEqual(expRec.success, false);
      assert.ok(expRec.error?.toLowerCase().includes('expired'));

      const emptyToken = createInterviewToken('EXP-05', 'ws-dental-demo-01');
      dbInstance.commit((d) => {
        d.interviewSessions[emptyToken]!.consentGiven = true;
      });
      const emptyComplete = completeInterviewSession(emptyToken, 'Empty Clinic');
      assert.strictEqual(emptyComplete.success, false);

      const validToken = createInterviewToken('EXP-05', 'ws-dental-demo-01');
      const r = recordInterviewResponse(
        validToken,
        'Reminders?',
        'We spend 90 minutes daily on WhatsApp reminders and commit to a 14-day pilot.',
        true
      );
      assert.strictEqual(r.success, true);

      dbInstance.reload();
      assert.strictEqual(dbInstance.getDb().interviewSessions[validToken]?.responses.length, 1);

      const c1 = completeInterviewSession(validToken, 'Restart Safe Dental');
      assert.strictEqual(c1.success, true);
      const countAfterFirst = dbInstance.getDb().experiments.find((e) => e.id === 'EXP-05')!.responsesCurrent;

      const c2 = completeInterviewSession(validToken, 'Restart Safe Dental');
      assert.strictEqual(c2.success, false);
      assert.strictEqual(dbInstance.getDb().experiments.find((e) => e.id === 'EXP-05')!.responsesCurrent, countAfterFirst);

      const w1 = withdrawParticipantSession(validToken);
      assert.strictEqual(w1.success, true);
      const countAfterWithdraw = dbInstance.getDb().experiments.find((e) => e.id === 'EXP-05')!.responsesCurrent;
      assert.strictEqual(countAfterWithdraw, countAfterFirst - 1);

      const w2 = withdrawParticipantSession(validToken);
      assert.strictEqual(w2.success, false);
      assert.strictEqual(dbInstance.getDb().experiments.find((e) => e.id === 'EXP-05')!.responsesCurrent, countAfterWithdraw);
    });

    await t.test('10. Static frontend security & accessibility audit across all views and components', () => {
      const scanDirs = [path.resolve(process.cwd(), 'src/views'), path.resolve(process.cwd(), 'src/components')];
      const files: string[] = [];
      for (const dir of scanDirs) {
        for (const entry of fs.readdirSync(dir)) {
          if (entry.endsWith('.tsx') || entry.endsWith('.ts')) {
            files.push(path.join(dir, entry));
          }
        }
      }
      assert.ok(files.length >= 6, 'Expected at least 6 frontend view/component source files');

      let ariaHits = 0;
      let reducedMotionHits = 0;

      for (const file of files) {
        const content = fs.readFileSync(file, 'utf-8');
        assert.strictEqual(content.includes('dangerouslySetInnerHTML'), false, `Unsafe dangerouslySetInnerHTML in ${file}`);
        assert.strictEqual(/\binnerHTML\b/.test(content), false, `Unsafe innerHTML in ${file}`);
        assert.strictEqual(/\beval\s*\(/.test(content), false, `Unsafe eval() in ${file}`);
        assert.strictEqual(/javascript:/i.test(content), false, `Unsafe javascript: URI in ${file}`);
        if (/aria-[a-z]+=/i.test(content)) ariaHits++;
        if (/useReducedMotion|prefers-reduced-motion|reducedMotion/.test(content)) reducedMotionHits++;
      }

      const appShell = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AppShell.tsx'), 'utf-8');
      const commandCenter = fs.readFileSync(path.resolve(process.cwd(), 'src/views/CommandCenterView.tsx'), 'utf-8');
      assert.ok(appShell.includes('<nav') && appShell.includes('<header'), 'AppShell must expose nav and header landmarks');
      assert.ok(commandCenter.includes('<main'), 'CommandCenterView must expose main landmark');
      assert.ok(ariaHits >= 4, `Expected broad ARIA accessibility coverage across views/components, got ${ariaHits}`);
      assert.ok(reducedMotionHits >= 2, `Expected reduced-motion support across animated components, got ${reducedMotionHits}`);
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await new Promise<void>((resolve) => originServer.close(() => resolve()));
    fs.rmSync(storePath, { force: true });
  }
});
