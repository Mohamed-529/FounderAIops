// Run with node --import tsx scripts/verify-combined.mjs. No dotenv or server.ts boot.
import { createHash, randomUUID } from 'node:crypto';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { MongoClient } from 'mongodb';

const env = process.env;
const name = env.MONGODB_DB_NAME;
const secret = () => randomUUID().replaceAll('-', '');
let stage = 'credentials and temporary name';
function check(ok) { if (!ok) throw new Error(); }
function pass(message) { console.log('PASS', message); }
const hash = s => createHash('sha256').update(s).digest('hex');

// Compare raw BSON in memory without logging or copying customer content to disk.
async function fingerprint(db) {
  const collections = (await db.listCollections().toArray()).map(c => c.name).sort();
  check(collections.includes('app_state'));
  const digest = createHash('sha256');
  for (const key of collections) {
    digest.update(JSON.stringify(key));
    for await (const raw of db.collection(key).find({}, { raw: true }).sort({ _id: 1 })) {
      check(Buffer.isBuffer(raw));
      digest.update(raw);
    }
  }
  return digest.digest('hex');
}

async function runProcess(replay) {
  const child = fork(new URL(import.meta.url), [], {
    env: { ...env, NODE_ENV: 'test', APP_URL: '', FOUNDEROPS_DISABLE_JSON_FALLBACK: '1',
      SESSION_SECRET: secret(), FOUNDEROPS_ADMIN_PASSCODE: secret() },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc']
  });
  let result;
  child.on('message', msg => {
    if (msg.pass) pass(msg.pass);
    if (msg.stage) stage = msg.stage;
    if (msg.result) result = msg.result;
  });
  const done = once(child, 'exit');
  child.send({ replay });
  const [code] = await done;
  check(code === 0 && result);
  return result;
}

async function supervise() {
  const target = new URL(env.MONGODB_URI);
  check(target.protocol === 'mongodb+srv:' && target.hostname.endsWith('.mongodb.net'));
  const client = new MongoClient(env.MONGODB_URI, { readConcern: { level: 'majority' }, serverSelectionTimeoutMS: 12000 });
  const original = client.db('founderops');
  const temp = client.db(name);
  const owner = secret();
  let owned = false;
  let before;
  try {
    stage = 'read-only founderops baseline';
    before = await fingerprint(original);
    console.log('Temporary database', name);
    stage = 'temporary database permissions and isolation';
    check(!(await temp.listCollections().toArray()).length);
    await temp.createCollection('verification_owner');
    await temp.collection('verification_owner').insertOne({ _id: owner });
    owned = true;
    const replay = await runProcess(null);
    stage = 'independent majority reads';
    const doc = await temp.collection('app_state').findOne({ _id: 'primary' });
    const session = Object.values(doc.state.interviewSessions).find(s => s.experimentId === replay.experiment);
    check(session?.status === 'WITHDRAWN' && session.responses.length === 3 && session.consentGiven);
    check(doc.state.decisions.some(d => d.id === 'LOG' && d.status === 'REVALIDATION'));
    const snap = await temp.collection('graph_snapshots').findOne({ hash: replay.hash });
    check(snap?.decisions.some(d => d.id === 'LOG' && d.status === 'APPROVED'));
    pass('Atlas state, three answers and historical approval');
    await runProcess(replay);
    pass('fresh process reloaded Atlas and replayed the approved graph');
  } finally {
    try {
      if (owned) {
        if (env.FOUNDEROPS_ALLOW_TEMP_DROP === 'yes' &&
            await temp.collection('verification_owner').findOne({ _id: owner })) {
          check(await temp.dropDatabase());
          check(!(await temp.listCollections().toArray()).length);
          pass('temporary database removed');
        } else {
          console.log('BLOCKED cleanup', name);
          process.exitCode = 2;
        }
      }
    } catch {
      console.log('BLOCKED cleanup', name);
      process.exitCode = 2;
    } finally {
      try {
        if (before) {
          const after = await fingerprint(original);
          if (before !== after) {
            console.log('FAIL original records differ, investigate concurrent activity');
            process.exitCode = 1;
          } else pass('founderops contents unchanged');
        }
      } finally { await client.close(); }
    }
  }
}

async function application(replay) {
  const mark = stage => process.send({ stage });
  const report = pass => process.send({ pass });
  mark('isolated API startup');
  const { dbInstance, resolveMongoDbName } = await import('../src/backend/persistence.ts');
  const { createApiApp } = await import('../src/backend/app.ts');
  check(resolveMongoDbName() === name);
  const storage = await dbInstance.initMongoStorage();
  check(storage.jsonFallbackDisabled && storage.mongoConnected && storage.mongoDbName === name && storage.storageEngine === 'mongodb');
  if (replay) check(storage.mongoLoadedFromAtlas);
  const server = createApiApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    let token;
    async function api(path, body) {
      const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/v1/' + path, {
        method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(45000),
        headers: { 'Content-Type': 'application/json', ...(token && !path.startsWith('public/') ?
          { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body)
      });
      check(r.ok);
      return r.json();
    }
    token = (await api('auth/login', { email: 'priya@medtech.in', passcode: env.FOUNDEROPS_ADMIN_PASSCODE })).token;
    check(token);
    const decision = async id => (await api('decisions')).find(d => d.id === id);
    async function verify(saved) {
      mark('cascade, unaffected branch and historical replay');
      check((await decision('LOG')).status === 'REVALIDATION');
      check((await decision('VAN')).status === 'PAUSED');
      check((await decision('FUEL')).versionHash === saved.unaffected);
      const graph = await api('monitor/graph?version=' + encodeURIComponent(saved.version));
      check(graph.nodes.some(n => n.id === 'LOG' && n.status === 'APPROVED'));
      check(graph.snapshots.some(s => s.version === saved.version && s.hash === saved.hash));
      return saved;
    }
    if (replay) return await verify(replay);
    mark('Gemini extraction');
    const draft = await api('decisions/extract', {
      action: 'Launch a refrigerated freight dispatch pilot. Use one criterion requiring one signed paid pilot from one carrier.'
    });
    const telemetry = draft._telemetry;
    check(telemetry.model.startsWith('gemini') && draft.assumptions.length && draft.acceptanceCriteria.length);
    report('extraction ' + telemetry.model + ', tokens ' + Number(telemetry.usage?.total_tokens || 0));
    check(draft.acceptanceCriteria[0].requiredThreshold === 1);
    mark('decision graph and exact evidence');
    for (const [id, shortTitle, dependentOn] of [['LOG', draft.shortTitle], ['VAN', 'Lease vans', 'LOG'], ['FUEL', 'Fuel cost study']]) {
      await api('decisions', { id, shortTitle, dependentOn, commitment: id === 'LOG' ? draft.commitmentSummary : '',
        acceptanceCriteria: [{ id: 'AC-' + id, label: id === 'LOG' ? draft.acceptanceCriteria[0].statement : 'One paid pilot', currentCount: 0,
          requiredCount: 1, status: 'UNKNOWN', causalSummary: 'Pending' }] });
    }
    mark('Gemini classification and ingestion');
    const excerpt = 'Our fleet director signed the refrigerated dispatch trial order and wired the deposit yesterday.';
    const evidence = await api('decisions/LOG/evidence', { excerpt, sourceContent: 'Notes: ' + excerpt,
      title: 'Carrier pilot', affects: 'AC-LOG' });
    const semantic = evidence.classification;
    check(semantic.source === 'gemini-hybrid' && semantic.aiCalls === 1 && semantic.classification === 'SUPPORTING');
    report('Gemini classification, tokens ' + Number(semantic.tokens?.total || 0));
    check(evidence.provenance.verified && evidence.provenance.startOffset === 7 && evidence.provenance.excerptHash === hash(excerpt));
    const d = await decision('LOG');
    check(d.acceptanceCriteria[0].status === 'PASS' && d.status === 'NEEDS REVIEW');
    mark('authenticated approval and launch');
    check((await api('decisions/LOG/judgment', { actionType: 'approve', expectedVersionHash: d.versionHash })).status === 'APPROVED');
    const snapshot = (await api('monitor/graph')).snapshots[0];
    const saved = { version: snapshot.version, hash: snapshot.hash, unaffected: (await decision('FUEL')).versionHash };
    const exp = await api('experiments', { linkedDecisionId: 'LOG', linkedCriterionId: 'AC-LOG',
      title: 'Carrier interview', description: 'Dispatch validation', successCriteria: 'One paid pilot' });
    saved.experiment = exp.id;
    const link = await api('experiments/' + exp.id + '/launch', {
      founderSignature: 'Priya Krishnan', snapshotVersion: (await decision('LOG')).versionHash });
    report('exact provenance, separate founder approval and signed launch');
    mark('consented adaptive interview');
    const path = 'public/interviews/' + link.interviewToken;
    await api(path);
    let question = 'How do you dispatch refrigerated freight?';
    let step = 1;
    for (const answer of ['We call each driver manually to check the temperature.', 'We lose two hours per shift.',
      'We are willing to pay $500 per month for a paid pilot.']) {
      const r = await api(path + '/response', { question, answer, consentGiven: true, step: ++step });
      if (step <= 3) check(r.adaptiveSource === 'gemini' && r.nextQuestion && r.nextQuestion !== question);
      question = r.nextQuestion;
    }
    check((await api(path + '/complete', { organizationName: 'Test Freight' })).status === 'COMPLETED');
    report('two Gemini follow-ups and completion');
    mark('participant and evidence withdrawal');
    check((await api(path + '/withdraw', {})).success);
    check((await decision('LOG')).evidence.some(e => e.status === 'WITHDRAWN'));
    await api('decisions/LOG/evidence/' + evidence.evidenceId + '/reclassify', { status: 'WITHDRAWN' });
    return await verify(saved);
  } finally {
    server.close();
    await dbInstance.closeMongo();
  }
}

if (!env.MONGODB_URI || !env.GEMINI_API_KEY || !/^fo_e2e_[a-f0-9]{24}$/.test(name || '')) {
  console.error('BLOCKED: require MONGODB_URI, GEMINI_API_KEY and fo_e2e_ plus 24 lowercase hex digits');
  process.exitCode = 2;
} else if (process.send) {
  process.once('message', async ({ replay }) => {
    try {
      const result = await application(replay);
      process.send({ result }, () => process.exit(0));
    } catch { process.exit(1); }
  });
} else {
  supervise().catch(err => {
    const blocked = [13, 18].includes(err.code) || err.name === 'MongoServerSelectionError';
    console.error(blocked ? 'BLOCKED' : 'FAIL', stage);
    process.exitCode = blocked ? 2 : 1;
  });
}
