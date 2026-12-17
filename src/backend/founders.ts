import { randomUUID, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { WORKSPACE_USERS, type AuthPrincipal } from './auth.ts';
import { createDefaultDb, dbInstance, type AppDatabase } from './persistence.ts';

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
