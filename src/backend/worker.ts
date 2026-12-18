import { researchCooldown } from './research.ts';
import { executeAgent } from './agent.ts';
import crypto from 'node:crypto';
import { dbInstance } from './persistence.ts';
import { runAutonomousExpiryMonitor } from './regression.ts';

let running = false;

// One consumer per monolith. A retry only sees evidence still active after the prior attempt.
export async function runWorkerTick(now = Date.now()): Promise<number> {
  if (running) return 0;
  running = true;
  try {
    const db = dbInstance.getDb();
    if (db.jobs.some(j => j.status === 'RUNNING')) dbInstance.recoverStaleRunningJobs(now);
    for (const { workspaceId } of db.workspaces) {
      const due = db.decisions.filter(d => d.workspaceId === workspaceId).flatMap(d =>
        d.evidence.filter(e => e.accepted && e.status === 'VERIFIED' && e.expiresAt && Date.parse(e.expiresAt) <= now)
          .map(e => [d.id, e.id, e.versionHash, e.expiresAt]));
      if (!due.length || db.jobs.some(j => j.workspaceId === workspaceId && j.jobType === 'EXPIRY' &&
          (j.status === 'PENDING' || j.status === 'RUNNING'))) continue;
      const key = crypto.createHash('sha256').update(JSON.stringify(due)).digest('hex');
      dbInstance.enqueueJob({ workspaceId, jobType: 'EXPIRY', payload: {}, idempotencyKey: 'expiry-' + key });
    }

    // Snapshot candidates once. A failed job gets at most one attempt per tick.
    const batch = db.jobs.filter(j => j.jobType !== 'RESEARCH' && j.status === 'PENDING' && j.attempts < j.maxAttempts).slice(0, 8);
    let processed = 0;
    for (const candidate of batch) {
      const job = dbInstance.claimNextJob(candidate.workspaceId, 30_000, candidate.id);
      if (!job) continue;
      await dbInstance.flushMongo();
      const activeJob = dbInstance.getDb().jobs.find(j => j.id === job.id);
      if (!activeJob || activeJob.status !== 'RUNNING' || Date.parse(activeJob.leaseExpiresAt!) <= Date.now()) continue;
      processed++;
      try {
        if (job.jobType !== 'EXPIRY') throw new Error('Unsupported job type');
        const result = runAutonomousExpiryMonitor(job.workspaceId, now);
        dbInstance.completeJob(job.id, { expired: result.expiredEvidenceItems.length, reopened: result.reopenedDecisions });
      } catch (err) {
        dbInstance.failJobWithRetry(job.id, err instanceof Error ? err.message : 'Expiry worker failed');
      }
    }
    await dbInstance.flushMongo();
    return processed;
  } finally {
    running = false;
  }
}

// Long provider requests must not delay expiry sweeps or server readiness.
let researching = false;
export async function runResearchTick() {
  if (researching) return;
  researching=true;
  try {
    const candidate=dbInstance.getDb().jobs.find(j=>j.jobType==='RESEARCH' && j.status==='PENDING' && j.attempts<j.maxAttempts && !researchCooldown(j.error, j.updatedAt));
    if (!candidate) return;
    const job=dbInstance.claimNextJob(candidate.workspaceId,420_000,candidate.id);
    if (!job) return;
    await dbInstance.awaitDurableCommit();
    await executeAgent(job);
    await dbInstance.awaitDurableCommit();
  } finally { researching=false; }
}
