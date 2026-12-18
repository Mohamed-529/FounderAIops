import { MongoClient } from 'mongodb';
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import dns from 'node:dns/promises';

test('research contracts with synthetic provider fixtures, real worker, founder and interview APIs', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'agent-'));
  const port = process.env.FOUNDEROPS_LOCAL_TEST_MONGO_PORT;
  if (port) assert.match(port, /^\d{4,5}$/);
  const uri = port ? 'mongodb://127.0.0.1:' + port : '';
  const name = 'fo_test_' + randomUUID().replaceAll('-', '').slice(0, 20);
  Object.assign(process.env, {
    NODE_ENV: 'test',
    FOUNDEROPS_STORE_PATH: join(dir, 'state.json'),
    MONGODB_URI: uri,
    MONGODB_DB_NAME: name,
    FOUNDEROPS_DISABLE_JSON_FALLBACK: port ? '1' : '0',
    SESSION_SECRET: randomUUID(),
    FOUNDEROPS_ADMIN_PASSCODE: randomUUID(),
    GEMINI_API_KEY: '',
    TAVILY_API_KEY: '',
  });
  const { dbInstance } = await import('../persistence.ts');
  const { createApiApp } = await import('../app.ts');
  const { runResearchTick, runWorkerTick } = await import('../worker.ts');
  const client = uri ? new MongoClient(uri) : null;
  if (client) {
    assert.deepEqual(await client.db(name).listCollections().toArray(), []);
    assert.ok((await dbInstance.initMongoStorage()).mongoConnected);
    t.after(async () => {
      await dbInstance.closeMongo();
      await client.db(name).dropDatabase();
      await client.close();
    });
  }
  async function restart() {
    if (!client) return dbInstance.reload();
    await dbInstance.closeMongo();
    assert.ok((await dbInstance.initMongoStorage()).mongoLoadedFromAtlas);
  }
  const server = createApiApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const base = 'http://127.0.0.1:' + addr.port + '/api/v1/';
  const realFetch = globalThis.fetch;
  const call = async (path: string, token: string, body?: object, status = 200) => {
    const response = await realFetch(base + path, {
      method: body ? 'POST' : 'GET',
      body: JSON.stringify(body),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    });
    assert.equal(response.status, status, path + ' HTTP ' + response.status);
    return response.json().catch(() => null);
  };
  const register = (founderName: string) =>
    call('auth/register', '', { founderName, email: randomUUID() + '@example.org', password: randomUUID() }, 201);
  const { token: a } = await register('North');
  const { token: b } = await register('South');
  const input = { objective: 'Test cold storage software for UK freight operators' };
  await call('research', a, input, 503);
  process.env.GEMINI_API_KEY = 'fixture-only';
  const { id } = await call('research', a, input, 202);
  assert.equal((await call('research', a, input)).id, id);
  await call('research/' + id + '/cancel', b, {}, 404);
  await call('research/' + id + '/cancel', a, {});
  const start = await call('research', a, input, 202);
  assert.notEqual(start.id, id);
  const candidate = dbInstance.getDb().jobs.find((j) => j.id === start.id)!;
  dbInstance.claimNextJob(candidate.workspaceId, 1, start.id);
  await restart();
  await runWorkerTick(Date.now() + 1000);
  assert.equal(dbInstance.getDb().jobs.find((j) => j.id === start.id)?.status, 'PENDING');
  const quotes = [
    'Example Cold offers UK refrigerated freight software.',
    'Example Fleet operates UK refrigerated freight vehicles.',
  ];
  const facts = quotes.map((excerpt, page) => ({
    page,
    excerpt,
    organization: page ? 'Example Fleet' : 'Example Cold',
    kind: page ? 'prospect' : 'competitor',
    stance: 'context',
    fitTerm: 'freight',
    relevance: 'UK freight business',
  }));
  const proposal = {
    title: 'Evaluate software',
    hypothesis: 'Buyers will pay for tracking',
    basis: 1,
    question: 'How do you track vehicles?',
    signal: 'Willing to pay for a pilot',
  };
  const answer = 'We are willing to pay $500 per month for a paid pilot.';
  const replies = [
    {
      industry: 'freight',
      geography: 'UK',
      budget: 'unknown',
      constraints: 'unknown',
      profile: 'freight operators',
      marketQuery: 'UK freight software',
      customerQuery: 'UK freight companies',
      gapQuery: 'UK cold storage',
    },
    {
      facts: [...facts, facts[0], { ...facts[1], excerpt: 'This fabricated quote is not in the source.' }],
      uncertainty: 'Pricing unknown',
    },
    { facts, uncertainty: 'Pricing unknown' },
    proposal,
    { supports: true, excerpt: answer },
  ];
  let searches = 0;
  t.mock.method(dns, 'lookup', async () => [{ address: '93.184.216.34' }]);
  t.mock.method(dns, 'resolve4', async () => []);
  t.mock.method(dns, 'resolve6', async () => []);
  t.mock.method(globalThis, 'fetch', async (url: string, opts: RequestInit) => {
    if (url.startsWith('https://generativelanguage.googleapis.com/')) {
      const payload = JSON.parse(String(opts.body));
      if (payload.tools)
        return Response.json({
          candidates: [
            {
              groundingMetadata: {
                groundingChunks: [
                  { web: { uri: 'https://' + (searches++ ? 'fleet' : 'seller') + '.example.org/' } },
                ],
              },
            },
          ],
        });
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(replies.shift()) }] } }] });
    }
    if (url === 'https://fleet.example.org/') return new Response(quotes[1] + ' info@fleet.example.org');
    if (url === 'https://seller.example.org/') return new Response(quotes[0]);
    throw Error('Unexpected provider');
  });
  await runResearchTick();
  await restart();
  const result = await call('research', a);
  assert.equal(result.studies.length, 1, JSON.stringify(result.jobs));
  const item = result.studies[0];
  assert.equal(item.study.facts.length, 2);
  assert.equal(item.study.drafts[0].channel, 'info@fleet.example.org');
  assert.deepEqual(await call('research', b), { jobs: [], studies: [] });
  const judgment = 'decisions/' + item.decisionId + '/judgment';
  await call(judgment, a, { actionType: 'approve', expectedVersionHash: item.version }, 409);
  const launch = 'experiments/' + item.id + '/launch';
  const signed = { founderSignature: 'North', snapshotVersion: item.version };
  await call(launch, b, signed, 404);
  const { interviewToken: token } = await call(launch, a, signed);
  const approve = 'research/' + item.id + '/authorize';
  const consent = { authorize: true, token, version: item.version };
  await call(approve, '', consent, 401);
  await call(approve, b, consent, 404);
  await call(approve, a, { ...consent, authorize: false }, 403);
  await call(approve, a, { ...consent, version: 'a'.repeat(64) }, 409);
  assert.equal((await call(approve, a, consent)).delivery, 'BLOCKED');
  const path = 'public/interviews/' + token;
  assert.equal((await call(path, '')).initialQuestion, proposal.question);
  await call(path + '/response', '', { question: proposal.question, answer, step: 4, consentGiven: true });
  await call(path + '/complete', '', { organizationName: 'Example Fleet' });
  const decision = (await call('decisions', a))[0];
  assert.equal(decision.acceptanceCriteria[0].status, 'PASS');
  assert.equal(decision.status, 'NEEDS REVIEW');
  await call(judgment, a, { actionType: 'approve', expectedVersionHash: decision.versionHash });
  await call(path + '/withdraw', '', {});
  assert.equal((await call('decisions', a))[0].status, 'REVALIDATION');
  assert.equal(searches, 3);
  assert.equal(replies.length, 0);
});

test('verification rejects fabricated names, directory-only prospect claims, missing fit terms and duplicated excerpts', async () => {
  const { verifyFacts, hash } = await import('../research.ts');
  const excerpt = 'Pacific Shipping handles refrigerated freight in Bristol.';
  const page = {
    url: 'https://pacific.example.org/',
    content: excerpt,
    retrieved: new Date().toISOString(),
    hash: hash(excerpt),
  };
  const fact = {
    page: 0,
    organization: 'Pacific Shipping',
    kind: 'prospect' as const,
    stance: 'context' as const,
    excerpt,
    fitTerm: 'freight',
    relevance: 'freight operator',
  };
  const verify = (facts: (typeof fact)[], url = page.url) =>
    verifyFacts({ facts, uncertainty: 'unknown' }, [{ ...page, url }]).facts;
  assert.equal(verify([fact, fact]).length, 1);
  assert.equal(verify([fact], 'https://directory.example.org/').length, 0);
  assert.equal(
    verify([
      { ...fact, fitTerm: 'London' },
      { ...fact, organization: 'Absent Corp' },
      { ...fact, excerpt: excerpt + ' Fake' },
    ]).length,
    0,
  );
});
