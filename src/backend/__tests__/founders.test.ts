import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { MongoClient } from 'mongodb';

test('isolated multi-founder API', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'founders-'));
  const port = process.env.FOUNDEROPS_LOCAL_TEST_MONGO_PORT;
  if (port) assert.match(port, /^\d{4,5}$/);
  const name = 'fo_test_' + randomUUID().replaceAll('-', '').slice(0, 20);
  const env = process.env;
  Object.assign(env, {
    NODE_ENV: 'test', FOUNDEROPS_STORE_PATH: join(dir, 'state.json'),
    MONGODB_URI: port ? 'mongodb://127.0.0.1:' + port : '', MONGODB_DB_NAME: name,
    FOUNDEROPS_DISABLE_JSON_FALLBACK: port ? '1' : '0', GEMINI_API_KEY: '',
    SESSION_SECRET: randomUUID(), FOUNDEROPS_ADMIN_PASSCODE: randomUUID(),
    FOUNDEROPS_JUDGE_PASSCODE: randomUUID(),
  });
  const { dbInstance } = await import('../persistence.ts');
  const { createApiApp } = await import('../app.ts');
  const { reserveAI, judge } = await import('../founders.ts');
  const { issueSessionToken } = await import('../auth.ts');
  const reader = port ? new MongoClient(env.MONGODB_URI!) : null;
  let owned = false;
  t.after(async () => {
    await dbInstance.closeMongo();
    if (reader && owned) await reader.db(name).dropDatabase();
    await reader?.close();
    rmSync(dir, { recursive: true, force: true });
  });
  if (reader) {
    assert.deepEqual(await reader.db(name).listCollections().toArray(), []);
    const storage = await dbInstance.initMongoStorage();
    assert.ok(storage.mongoConnected && storage.jsonFallbackDisabled && storage.mongoDbName === name);
    owned = true;
  }
  const server = createApiApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const base = 'http://127.0.0.1:' + addr.port + '/api/v1/';
  async function api(path: string, token = '', data?: object, status = 200, headers = {}) {
    const response = await fetch(base + path, { method: data ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, ...headers },
      body: JSON.stringify(data) });
    assert.equal(response.status, status, path.split('/')[0] + ' HTTP ' + response.status);
    return response.json();
  }
  const credentials = ['River', 'Sky'].map(founderName => ({
    email: founderName.toLowerCase() + '@example.org', founderName, password: randomUUID(),
  }));
  const signup = (i: number, status = 201) => api('auth/register', '', credentials[i], status);
  const registerA = (email: string) => fetch(base + 'auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...credentials[0], email }),
  });
  const [one, two, b] = await Promise.all([registerA('RIVER@example.org'), registerA('river@example.org'), signup(1)]);
  assert.deepEqual([one.status, two.status].sort(), [201, 409]);
  const a = await (one.ok ? one : two).json();
  const ws = a.user.workspaceId;
  await t.test('independent workspace ownership, salted credentials, duplicate race and throttling', async () => {
    assert.notEqual(a.user.userId, b.user.userId);
    assert.notEqual(ws, b.user.workspaceId);
    for (const f of [a,b]) {
      assert.deepEqual(await api('decisions', f.token), []);
      assert.deepEqual(await api('experiments', f.token), []);
      assert.equal((await api('workspace', f.token)).workspaceId, f.user.workspaceId);
      assert.equal(f.user.role, 'founder');
      assert.equal(f.user.demoMode, false);
      assert.ok(!JSON.stringify(f).includes('digest'));
    }
    assert.ok(!JSON.stringify(dbInstance.getDb()).includes(credentials[0].password));
    await api('auth/register', '', { ...credentials[0], role: 'admin', workspaceId: ws }, 400);
    await api('auth/register', '', { ...credentials[0], password: 'weak' }, 400);
    await signup(0, 429);
    await api('auth/login', '', { ...credentials[0], password: credentials[1].password }, 401);
    await api('auth/demo-session', '', {}, 403);
  });

  async function workflow(f: typeof a) {
    const call = (path: string, body?: object, status = 200) => api(path, f.token, body, status);
    await call('decisions', { id: 'LOG', shortTitle: f.user.founderName + ' freight',
      acceptanceCriteria: [{ id: 'AC-01', label: 'One paid pilot', requiredCount: 1, currentCount: 0,
        status: 'UNKNOWN', causalSummary: 'Pending' }] }, 201);
    const excerpt = 'Our dispatcher is willing to pay $500 per month for a paid pilot.';
    const ev = await call('decisions/LOG/evidence', { title: 'Carrier', excerpt, sourceContent: excerpt, affects: 'AC-01' }, 201);
    assert.ok(ev.provenance.verified);
    const d = (await call('decisions'))[0];
    assert.equal(d.status, 'NEEDS REVIEW');
    const approved = await call('decisions/LOG/judgment', { actionType: 'approve', expectedVersionHash: d.versionHash });
    assert.equal(approved.status, 'APPROVED');
    const x = await call('experiments', { linkedDecisionId: 'LOG', linkedCriterionId: 'AC-01',
      title: 'Carrier study', description: 'Delivery timing', successCriteria: 'One pilot' }, 201);
    const link = await call('experiments/' + x.id + '/launch', {
      founderSignature: f.user.founderName, snapshotVersion: (await call('decisions'))[0].versionHash });
    const path = 'public/interviews/' + link.interviewToken;
    assert.equal((await api(path)).workspaceId, undefined);
    const response = await api(path + '/response', '', { question: 'Dispatch?', answer: excerpt, consentGiven: true });
    assert.equal(response.adaptiveSource, 'contextual');
    await api(path + '/complete', '', {});
    return path;
  }
  const [first, second] = await Promise.all([workflow(a), workflow(b)]);
  await t.test('parallel same-ID workflows, scoped public withdrawal, snapshots, jobs, audit and SSE', async () => {
    assert.notEqual(first, second);
    const before = await api('decisions', b.token);
    const stream = await fetch(base + 'events', { headers: { Authorization: 'Bearer ' + b.token },
      signal: AbortSignal.timeout(8000) });
    const reader = stream.body!.pipeThrough(new TextDecoderStream()).getReader();
    assert.match((await reader.read()).value!, /CONNECTED/);
    await api(first + '/withdraw', '', {});
    await api('decisions', b.token, { id: 'ONLY-B', shortTitle: 'Independent project' }, 201);
    const frame = (await reader.read()).value!;
    assert.match(frame, /ONLY-B/);
    assert.doesNotMatch(frame, /INTERVIEW_WITHDRAWN/);
    await reader.cancel();
    await api('decisions/ONLY-B/falsify', a.token, {}, 404);
    assert.deepEqual((await api('decisions', b.token)).filter((d: {id:string}) => d.id === 'LOG'), before);
    assert.equal((await api(second)).status, 'COMPLETED');
    await api('decisions', a.token, undefined, 403, { 'X-Workspace-ID': b.user.workspaceId });
    await api('events?workspaceId=' + ws, b.token, undefined, 403);
    await api('decisions/DEC-01/judgment', a.token, { actionType: 'approve' }, 404);
    await api('experiments/EXP-05/launch', a.token, { founderSignature: 'River', snapshotVersion: 'wrong' }, 404);
    await api('workspace/reset', b.token, {}, 403);
    const rev = (await api('monitor/graph', a.token)).snapshots[0].version;
    await api('monitor/graph?version=' + rev, b.token, undefined, 409);
    dbInstance.enqueueJob({ workspaceId: ws, jobType: 'EXPIRY', payload: {}, idempotencyKey: 'only-a' });
    await dbInstance.awaitDurableCommit();
    assert.equal((await api('jobs', a.token)).length, 1);
    assert.deepEqual(await api('jobs', b.token), []);
    for (const record of await api('audit', a.token)) assert.equal(record.workspaceId, ws);
  });

  await t.test('judge is gated, isolated from founders and legacy sessions', async () => {
    const login = (email: string, passcode: string, status = 200) => api('auth/login', '', { email, passcode }, status);
    await login(judge.email, env.FOUNDEROPS_ADMIN_PASSCODE!, 401);
    const j = await login(judge.email, env.FOUNDEROPS_JUDGE_PASSCODE!);
    for (const email of ['aarav@dentalops.in','priya@medtech.in']) {
      const f = await login(email, env.FOUNDEROPS_ADMIN_PASSCODE!);
      assert.notEqual(f.user.workspaceId, j.user.workspaceId);
      await api('decisions', j.token, undefined, 403, { 'X-Workspace-ID': f.user.workspaceId });
    }
    assert.ok((await api('decisions', j.token)).length);
    await api('decisions/LOG/evidence', j.token, { title: 'Judge', excerpt: 'Test evidence', affects: 'AC-01' }, 404);
    await api('workspace/reset', j.token, {}, 403);
    for (const x of await api('experiments', j.token)) assert.equal(x.shareUrl, '');
  });

  await t.test('logout revokes only one session, expired and mismatched identities fail', async () => {
    const another = await api('auth/login', '', credentials[0]);
    await api('auth/logout', a.token, {});
    await api('auth/me', a.token, undefined, 401);
    await api('auth/me', another.token);
    await api('auth/me', issueSessionToken(a.user, -10), undefined, 401);
    await api('auth/me', issueSessionToken({ ...a.user, workspaceId: b.user.workspaceId }), undefined, 401);
  });
  await t.test('per-owner and global quota, UTC rollover and API refusal before model I/O', async () => {
    env.FOUNDEROPS_AI_PER_DAY = '1';
    env.FOUNDEROPS_AI_GLOBAL_PER_DAY = '2';
    assert.ok(reserveAI(ws));
    await dbInstance.awaitDurableCommit();
    assert.equal(reserveAI(ws), false);
    assert.ok(reserveAI(b.user.workspaceId));
    await dbInstance.awaitDurableCommit();
    assert.equal(reserveAI(judge.workspaceId), false);
    env.GEMINI_API_KEY = 'local-quota-rejection-only';
    await api('decisions/extract', b.token, { action: 'Launch pilot' }, 429);
    delete env.GEMINI_API_KEY;
    assert.ok(reserveAI(ws, new Date(Date.now() + 86400000)));
    await dbInstance.awaitDurableCommit();
  });
  await t.test('login IP throttle ignores untrusted forwarding headers', async () => {
    let limited = false;
    for (let i = 0; i < 21; i++) {
      const response = await fetch(base + 'auth/login', { method: 'POST', headers: { 'X-Forwarded-For': '192.0.2.' + i } });
      if (response.status === 429) { limited = true; break; }
    }
    assert.ok(limited);
  });
  await t.test('fresh process verifies both passwords, ownership, decisions and persisted logout', async () => {
    if (reader) {
      const saved = await reader.db(name).collection<{_id:string; state:any}>('app_state').findOne({ _id: 'primary' });
      assert.equal(saved?.state.founders.length, 2);
    }
    const child = spawnSync(process.execPath, ['--import','tsx','--input-type=module','-e', `
      import { dbInstance } from './src/backend/persistence.ts';
      import { authenticate } from './src/backend/founders.ts';
      import assert from 'node:assert/strict';
      if (process.env.MONGODB_URI) assert.ok((await dbInstance.initMongoStorage()).mongoLoadedFromAtlas);
      const state = dbInstance.getDb();
      for (const c of JSON.parse(process.env.SYNTHETIC)) {
        const user = await authenticate(c.email, c.password);
        assert.ok(user && state.decisions.some(d => d.workspaceId === user.workspaceId && d.shortTitle === c.founderName + ' freight'));
      }
      assert.equal(Object.keys(state.revokedSessions).length, 1);
      await dbInstance.closeMongo();
    `], { env: { ...env, SYNTHETIC: JSON.stringify(credentials) }, timeout: 30000 });
    assert.equal(child.status, 0);
  });
  await t.test('quick-session creates isolated workspace even when admin passcode is set', async () => {
    const q = await api('auth/quick-session', '', {}, 201);
    assert.equal(q.user.role, 'founder');
    assert.equal(q.user.demoMode, false);
    assert.notEqual(q.user.workspaceId, ws);
    assert.notEqual(q.user.workspaceId, 'ws-dental-demo-01');
    assert.ok((await api('decisions', q.token)).length >= 3);
    const graphNow = await api('monitor/graph', q.token);
    assert.ok(graphNow.snapshots.length >= 2);
    assert.equal(graphNow.nodes.find((n: any) => n.id === 'DEC-01')?.status, 'REVALIDATION');
    const graphBefore = await api('monitor/graph?version=v1.2', q.token);
    assert.equal(graphBefore.nodes.find((n: any) => n.id === 'DEC-01')?.status, 'APPROVED');
    assert.equal(graphBefore.nodes.find((n: any) => n.id === 'DEC-02')?.status, 'APPROVED');
    assert.ok((await api('audit', q.token)).length >= 2);
    await api('decisions', q.token, undefined, 403, { 'X-Workspace-ID': ws });
    await api('decisions', q.token, undefined, 403, { 'X-Workspace-ID': 'ws-dental-demo-01' });
    await api('decisions/ONLY-B/falsify', q.token, {}, 404);
    await api('auth/demo-session', '', {}, 403);
  });
});
