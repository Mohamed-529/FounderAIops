import { randomUUID, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { WORKSPACE_USERS, type AuthPrincipal } from './auth.ts';
import { captureGraphs, createDefaultDb, dbInstance, type AppDatabase } from './persistence.ts';

export type Identity = Pick<AuthPrincipal, 'userId'|'email'|'workspaceId'|'founderName'|'role'>;
export interface FounderAccount {
  identity: Identity;
  salt: string;
  digest: string;
}

export const judge: Identity = {
  userId: 'usr-judge', email: 'judge@founderops.invalid', workspaceId: 'ws-judge',
  founderName: 'Demo Judge', role: 'founder',
};

export const registration = z.object({
  email: z.string().trim().max(254).email().toLowerCase(),
  founderName: z.string().trim().min(2).max(80).regex(/^[^\p{Cc}<>]+$/u),
  password: z.string().min(12).max(128).refine(v => v.trim().length >= 12),
}).strict();

export function lookup(email: string) {
  return WORKSPACE_USERS.find(u => u.email === email) ??
    (email === judge.email ? judge : dbInstance.getDb().founders?.find(a => a.identity.email === email)?.identity);
}

// Async scrypt, N=32768, r=8, p=3. Only the server stores the random salt and derived key.
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => err ? reject(err) : resolve(key)));
}

export async function authenticate(email: string, password: string) {
  const account = dbInstance.getDb().founders?.find(a => a.identity.email === email);
  const key = await derive(password, account?.salt ?? randomBytes(16).toString('hex'));
  return account && timingSafeEqual(key, Buffer.from(account.digest, 'hex')) ? account.identity : undefined;
}

export async function register(input: z.infer<typeof registration>) {
  const { email, founderName, password } = input;
  const salt = randomBytes(16).toString('hex');
  const digest = (await derive(password, salt)).toString('hex');
  // No await between the uniqueness check and the atomic account + workspace write.
  if (lookup(email)) return;
  const identity: Identity = { userId: randomUUID(), workspaceId: 'ws-' + randomUUID(), email, founderName, role: 'founder' };
  dbInstance.commit(db => {
    (db.founders ??= []).push({ identity, salt, digest });
    db.workspaces.push({ workspaceId: identity.workspaceId, founderName, workspaceName: founderName + ' Workspace' });
  }, { requireCurrentRevision: true });
  return identity;
}

export function provisionJudge() {
  if (dbInstance.getDb().workspaces.some(w => w.workspaceId === judge.workspaceId)) return;
  const fixture = createDefaultDb();
  const workspaceId = judge.workspaceId;
  dbInstance.commit(db => {
    db.workspaces.push({ workspaceId, founderName: judge.founderName, workspaceName: 'Judge sandbox' });
    for (const d of fixture.decisions.filter(d => d.workspaceId === 'ws-dental-demo-01')) {
      db.decisions.push({ ...d, workspaceId });
    }
    for (const e of fixture.experiments.filter(e => e.workspaceId === 'ws-dental-demo-01')) {
      db.experiments.push({ ...e, workspaceId, activeToken: undefined, shareUrl: '' });
    }
  }, { requireCurrentRevision: true });
}

export async function createQuickSession(): Promise<Identity> {
  const salt = randomBytes(16).toString('hex');
  const digest = (await derive(randomBytes(32).toString('hex'), salt)).toString('hex');
  const fixture = createDefaultDb();
  const workspaceId = 'ws-' + randomUUID();
  const identity: Identity = {
    userId: randomUUID(),
    workspaceId,
    email: `quick-${randomBytes(8).toString('hex')}@guest.founderops.invalid`,
    founderName: 'Guest Founder',
    role: 'founder',
  };
  const afterDecisions = fixture.decisions
    .filter(d => d.workspaceId === 'ws-dental-demo-01')
    .map(d => structuredClone({ ...d, workspaceId }));
  const beforeDecisions = structuredClone(afterDecisions);
  for (const dec of beforeDecisions) {
    if (dec.id === 'DEC-01') {
      dec.status = 'APPROVED';
      const ev07 = dec.evidence.find(e => e.id === 'EV-07');
      if (ev07) {
        ev07.status = 'VERIFIED';
        ev07.accepted = true;
      }
      const ac04 = dec.acceptanceCriteria.find(c => c.id === 'AC-04');
      if (ac04) {
        ac04.currentCount = 3;
        ac04.status = 'PASS';
        ac04.causalSummary = 'AC-04 PASSED: 3/3 verified clinic pilots active.';
      }
      const asm04 = dec.assumptions.find(a => a.id === 'ASM-04');
      if (asm04) asm04.status = 'VALID';
    } else if (dec.id === 'DEC-02') {
      dec.status = 'APPROVED';
      const ac05 = dec.acceptanceCriteria.find(c => c.id === 'AC-05');
      if (ac05) {
        ac05.currentCount = 1;
        ac05.status = 'PASS';
        ac05.causalSummary = 'AC-05 PASSED: Parent decision DEC-01 is APPROVED.';
      }
      const asm05 = dec.assumptions.find(a => a.id === 'ASM-05');
      if (asm05) asm05.status = 'VALID';
    }
  }
  dbInstance.commit(db => {
    (db.founders ??= []).push({ identity, salt, digest });
    db.workspaces.push({ workspaceId, founderName: identity.founderName, workspaceName: 'Quick Demo Workspace' });
    db.decisions.push(...beforeDecisions);
    for (const e of fixture.experiments.filter(e => e.workspaceId === 'ws-dental-demo-01')) {
      db.experiments.push({ ...e, workspaceId, activeToken: undefined, shareUrl: '' });
    }
    captureGraphs(db);
    db.decisions = [...db.decisions.filter(d => d.workspaceId !== workspaceId), ...afterDecisions];
    db.auditEvents.unshift(
      {
        id: `AUD-${randomUUID()}`,
        workspaceId,
        action: 'EXPERIMENT_PREPARED',
        meta: 'Prepared targeted revalidation experiment EXP-05 (awaiting founder approval)',
        timestamp: new Date().toISOString(),
        actor: 'Regression Engine',
      },
      {
        id: `AUD-${randomUUID()}`,
        workspaceId,
        action: 'REGRESSION_CASCADE_DETECTED',
        meta: 'DentCare Clinic (EV-07) withdrew -> AC-04 FAIL (2/3) -> DEC-01 REOPENED & DEC-02 PAUSED',
        timestamp: new Date().toISOString(),
        actor: 'Regression Engine',
      }
    );
  }, { requireCurrentRevision: true });
  return identity;
}

function limit(key: string, fallback: number) {
  const n = Number(process.env[key]);
  return Number.isSafeInteger(n) && n >= 0 ? n : fallback;
}

// Reserve before provider I/O. Failed calls also cost a slot to bound retries.
export function reserveAI(workspaceId: string, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  const previous = dbInstance.getDb().aiUsage;
  const usage: NonNullable<AppDatabase['aiUsage']> = previous?.day === day
    ? previous : { day, total: 0, byWorkspace: {} };
  const used = usage.byWorkspace[workspaceId] ?? 0;
  if (used >= limit('FOUNDEROPS_AI_PER_DAY', 30) || usage.total >= limit('FOUNDEROPS_AI_GLOBAL_PER_DAY', 200)) return false;
  dbInstance.commit(db => {
    db.aiUsage = { day, total: usage.total + 1, byWorkspace: { ...usage.byWorkspace, [workspaceId]: used + 1 } };
  }, { requireCurrentRevision: true });
  return true;
}
