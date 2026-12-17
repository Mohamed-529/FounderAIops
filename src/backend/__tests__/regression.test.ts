import test from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { dbInstance } from '../persistence.ts';
import { computeDependencyGraph, detectCycle, evaluateRegressionEngine } from '../regression.ts';
import { classifyEvidenceText } from '../classifier.ts';
import {
  abandonInterviewSession,
  completeInterviewSession,
  createInterviewToken,
  getInterviewSession,
  propagateDecisionCascade,
  recordInterviewResponse,
} from '../experiments.ts';

test('FounderOps Phase 6 & Phase 8 Autonomous Decision Regression & Interview Integrity Tests', async (t) => {
  const storePath = path.join(os.tmpdir(), `founderops-reg-${process.pid}-${Date.now()}.json`);
  dbInstance.useStoreFile(storePath);
  dbInstance.reset();
  t.after(() => fs.rmSync(storePath, { force: true }));

  await t.test('1. Evidence withdrawal changes threshold from 3/3 to 2/3 and triggers revalidation', () => {
    // Record a real change and its reversal, then read the prior committed state.
    for (const active of [true, false]) dbInstance.commit(db => {
      const dec = db.decisions.find(d => d.id === 'DEC-01')!;
      const ev = dec.evidence.find(e => e.id === 'EV-07')!;
      ev.status = active ? 'VERIFIED' : 'WITHDRAWN';
      ev.accepted = active;
      const criterion = dec.acceptanceCriteria.find(c => c.id === 'AC-04')!;
      criterion.currentCount = active ? 3 : 2;
      criterion.status = active ? 'PASS' : 'FAIL';
    });
    const graphBefore = computeDependencyGraph('v1.2');
    const ac04Before = graphBefore.nodes.find((n) => n.id === 'AC-04');
    assert.strictEqual(ac04Before?.status, 'PASS (3/3)');

    const graphAfter = computeDependencyGraph('v1.3');
    const ac04After = graphAfter.nodes.find((n) => n.id === 'AC-04');
    assert.strictEqual(ac04After?.status, 'FAIL (2/3)');

    const dec01 = graphAfter.nodes.find((n) => n.id === 'DEC-01');
    assert.strictEqual(dec01?.status, 'REVALIDATION');
  });

  await t.test('2. Direct and multi-level dependency propagation (DEC-01 -> DEC-02)', () => {
    const evaluation = evaluateRegressionEngine();
    assert.strictEqual(evaluation.cascadeTriggered, true);
    assert.ok(evaluation.affectedDecisions.includes('DEC-01'));
    assert.ok(evaluation.affectedDecisions.includes('DEC-02'));
  });

  await t.test('3. Unaffected branch preservation (DEC-03 remains untouched)', () => {
    const evaluation = evaluateRegressionEngine();
    assert.ok(evaluation.unaffectedDecisions.includes('DEC-03'));
  });

  await t.test('4. Circular dependency rejection', () => {
    const cyclicEdges = [
      { from: 'DEC-01', to: 'DEC-02', status: 'ACTIVE' as const },
      { from: 'DEC-02', to: 'DEC-01', status: 'ACTIVE' as const },
    ];
    const hasCycle = detectCycle(cyclicEdges);
    assert.strictEqual(hasCycle, true, 'Circular dependency successfully detected and rejected');
  });

  await t.test('5. Contradictory evidence & ambiguity classification metrics', () => {
    const contradictory = classifyEvidenceText('We are terminating our pilot agreement.');
    assert.strictEqual(contradictory.classification, 'CONTRADICTORY');

    const supporting = classifyEvidenceText('We are happy to commit to a 14-day WhatsApp reminder pilot.');
    assert.strictEqual(supporting.classification, 'SUPPORTING');
  });

  await t.test('6. Historical snapshot cryptographic integrity', () => {
    const graph = computeDependencyGraph('v1.3');
    assert.strictEqual(graph.snapshots.length, 3);
    for (const snap of graph.snapshots) {
      assert.ok(snap.hash);
      assert.strictEqual(snap.hash.length, 64);
    }
  });

  await t.test('7. Database persistence across restart simulation', () => {
    const db = dbInstance.getDb();
    assert.ok(db.decisions.length > 0);
    const reloaded = dbInstance.reload();
    assert.deepStrictEqual(reloaded.workspaces, db.workspaces);
  });

  await t.test('8. Exit early records ABANDONED without incrementing verified experiment responses', () => {
    const beforeCount = dbInstance.getDb().experiments.find((e) => e.id === 'EXP-04')?.responsesCurrent ?? 0;
    const token = createInterviewToken('EXP-04', 'ws-dental-demo-01');
    const abandonRes = abandonInterviewSession(token);
    assert.strictEqual(abandonRes.success, true);
    assert.strictEqual(getInterviewSession(token)?.status, 'ABANDONED');
    const afterCount = dbInstance.getDb().experiments.find((e) => e.id === 'EXP-04')?.responsesCurrent ?? 0;
    assert.strictEqual(afterCount, beforeCount);
  });

  await t.test('9. Public interview rejects completion when participant consent is absent', () => {
    // Use approved running experiment EXP-04 to test mandatory consent gate
    const token = createInterviewToken('EXP-04', 'ws-dental-demo-01');
    const recRes = recordInterviewResponse(token, 'How do you handle reminders?', 'Manual WhatsApp messages', false);
    assert.strictEqual(recRes.success, false);
    assert.strictEqual(recRes.statusCode, 400);
    assert.equal(dbInstance.getDb().interviewSessions[token].responses.length, 0);
    const completeRes = completeInterviewSession(token, 'No Consent Clinic');
    assert.strictEqual(completeRes.success, false);
    assert.ok(completeRes.error?.toLowerCase().includes('consent'));
  });

  await t.test('10. Multi-level 3-hop cascade (DEC-01 -> DEC-02 -> DEC-04) pauses downstream chain while preserving DEC-03', () => {
    dbInstance.reset();
    dbInstance.commit((d) => {
      d.decisions.push({
        id: 'DEC-04',
        workspaceId: 'ws-dental-demo-01',
        shortTitle: 'Regional clinic sales expansion',
        fullTitle: 'Hire regional clinic account executive after onboarding rollout',
        subtitle: 'Dependent on DEC-02',
        status: 'APPROVED',
        budget: 140000,
        timeline: '90 days',
        lastUpdated: '2026-12-16 05:00 IST',
        commitment: 'Commit ₹1,40,000 for regional sales expansion once onboarding specialist is active.',
        dependentOn: 'DEC-02',
        nextActionLabel: 'View dependency',
        nextActionTarget: 'monitor',
        acceptanceCriteria: [
          {
            id: 'AC-07',
            label: 'Parent decision DEC-02 remains valid',
            currentCount: 1,
            requiredCount: 1,
            status: 'PASS',
            causalSummary: 'Parent DEC-02 valid.',
          },
        ],
        assumptions: [],
        evidence: [],
        consequencesSummary: 'Paused when DEC-02 is paused.',
      });
      const dec01 = d.decisions.find((item) => item.id === 'DEC-01')!;
      propagateDecisionCascade(d, dec01);
    });

    const db = dbInstance.getDb();
    assert.strictEqual(db.decisions.find((d) => d.id === 'DEC-02')?.status, 'PAUSED');
    assert.strictEqual(db.decisions.find((d) => d.id === 'DEC-04')?.status, 'PAUSED');
    assert.strictEqual(db.decisions.find((d) => d.id === 'DEC-03')?.status, 'NEEDS REVIEW');

    const graph = computeDependencyGraph('v1.3');
    assert.ok(graph.evaluation.affectedDecisions.includes('DEC-01'));
    assert.ok(graph.evaluation.affectedDecisions.includes('DEC-02'));
    assert.ok(graph.evaluation.affectedDecisions.includes('DEC-04'));
    assert.ok(graph.evaluation.unaffectedDecisions.includes('DEC-03'));
  });
});
