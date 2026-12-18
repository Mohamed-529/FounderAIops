// Run with node --import tsx scripts/verify-combined.mjs. Research mode reads allowlisted .env keys only.
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { parse } from 'dotenv';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { MongoClient } from 'mongodb';

import { VerificationFailure, failureLabel, readApi } from './combined-diagnostics.mjs';

const env = process.env;
const local = process.argv.includes('--local-two');
const researchMode = process.argv.includes('--research');
if (researchMode && (local || process.argv.includes('--two-founders'))) {
  console.error('Use --research alone for the live research check.');
  process.exit(2);
}
if (researchMode && !process.send) {
  // Never import a deployment database name, APP_URL or cleanup flag from .env.
  const file = new URL('../.env', import.meta.url);
  const settings = existsSync(file) ? parse(readFileSync(file)) : {};
  for (const key of ['GEMINI_API_KEY','TAVILY_API_KEY','MONGODB_URI','FOUNDEROPS_SEARCH_MODE',
    'FOUNDEROPS_AI_PER_DAY','FOUNDEROPS_AI_GLOBAL_PER_DAY']) {
    if (!env[key] && settings[key]) env[key] = settings[key];
  }
  if (process.argv.includes('--tavily-first')) env.FOUNDEROPS_SEARCH_MODE = 'tavily-first';
  if (process.argv.includes('--isolated-drop')) {
    env.MONGODB_DB_NAME = 'fo_e2e_' + randomUUID().replaceAll('-', '').slice(0, 24);
    env.FOUNDEROPS_ALLOW_TEMP_DROP = 'yes';
  }
  const mode = env.FOUNDEROPS_SEARCH_MODE?.trim().toLowerCase() || 'google-first';
  if (!['google-first','tavily-first'].includes(mode)) {
    console.error('BLOCKED invalid FOUNDEROPS_SEARCH_MODE');
    process.exit(2);
  }
  const required = ['GEMINI_API_KEY','MONGODB_URI',...(mode==='tavily-first'?['TAVILY_API_KEY']:[])];
  const missing = required.filter(k => !env[k]?.trim());
  if (missing.length) {
    console.error('BLOCKED missing',missing.join(', '));
    process.exit(2);
  }
  console.log('Search mode',mode);
}
const multi = researchMode || local || process.argv.includes('--two-founders');
if (local) {
  // This mode cannot send data to a provider or select an external database.
  check(/^\d{4,5}$/.test(env.FOUNDEROPS_LOCAL_TEST_MONGO_PORT || ''));
  env.MONGODB_URI = 'mongodb://127.0.0.1:' + env.FOUNDEROPS_LOCAL_TEST_MONGO_PORT;
  env.GEMINI_API_KEY = '';
  env.FOUNDEROPS_ALLOW_TEMP_DROP = 'yes';
}
if (multi && !process.send && (local || !env.MONGODB_DB_NAME)) {
  env.MONGODB_DB_NAME = 'fo_e2e_' + randomUUID().replaceAll('-', '').slice(0, 24);
}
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

async function runProcess(replay, founders) {
  const child = fork(new URL(import.meta.url), process.argv.slice(2), {
    env: { ...env, NODE_ENV: 'test', APP_URL: '', FOUNDEROPS_DISABLE_JSON_FALLBACK: '1',
      SESSION_SECRET: secret(), FOUNDEROPS_ADMIN_PASSCODE: secret() },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc']
  });
  let result, failure;
  child.on('message', msg => {
    if (msg.failure) failure = msg.failure;
    if (msg.trace) console.log('TRACE',msg.trace);
    if (msg.source) console.log('SOURCE',JSON.stringify(msg.source));
    if (msg.pass) pass(msg.pass);
    if (msg.stage) stage = msg.stage;
    if (msg.result) result = msg.result;
  });
  const done = once(child, 'exit');
  child.send({ replay, founders });
  const [code] = await done;
  if (failure) throw new VerificationFailure(failure);
  check(code === 0 && result);
  return result;
}

async function supervise() {
  const target = new URL(env.MONGODB_URI);
  if (!local) check(target.protocol === 'mongodb+srv:' && target.hostname.endsWith('.mongodb.net'));
  const client = new MongoClient(env.MONGODB_URI, { readConcern: { level: 'majority' }, serverSelectionTimeoutMS: 12000 });
  const original = client.db('founderops');
  const temp = client.db(name);
  const owner = secret();
  let owned = false;
  let before;
  try {
    stage = 'read-only founderops baseline';
    if (!multi) before = await fingerprint(original);
    if (local) console.log('LOCAL MongoDB only. Gemini and Atlas BLOCKED. Manual criterion, deterministic evidence, contextual questions.');
    console.log('Temporary database', name);
    stage = 'temporary database permissions and isolation';
    check(!(await temp.listCollections().toArray()).length);
    await temp.createCollection('verification_owner');
    await temp.collection('verification_owner').insertOne({ _id: owner });
    owned = true;
    const founders = multi ? (researchMode ? ['North'] : ['North','South']).map(founderName => ({
      founderName, email: secret() + '@example.org', password: secret()
    })) : [null];
    const replay = await runProcess(null, founders);
    stage = 'independent majority reads';
    const doc = await temp.collection('app_state').findOne({ _id: 'primary' });
    check(new Set(replay.map(r => r.workspaceId)).size === founders.length);
    for (const saved of replay) {
      const session = Object.values(doc.state.interviewSessions).find(s =>
        s.workspaceId === saved.workspaceId && s.experimentId === saved.experiment);
      check(session?.status === 'WITHDRAWN' && session.responses.length === 3 && session.consentGiven);
      check(doc.state.decisions.some(d => d.workspaceId === saved.workspaceId && d.id === (saved.decisionId ?? 'LOG') && d.status === 'REVALIDATION'));
      const snap = await temp.collection('graph_snapshots').findOne({ workspaceId: saved.workspaceId, hash: saved.hash });
      check(snap?.decisions.some(d => d.id === (saved.decisionId ?? 'LOG') && d.status === 'APPROVED'));
    }
    pass('MongoDB majority reads, three answers and historical approval per workspace');
    await runProcess(replay, founders);
    pass('fresh API process authenticated and replayed each approved graph');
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

async function application(previous, founders) {
  const mark = stage => process.send({ stage });
  const stages = founders.map(() => previous ? 'login' : 'authentication');
  if (researchMode) {
    const { researchTrace } = await import('../src/backend/research.ts');
    researchTrace.subscribe(trace => process.send({trace}));
  }
  mark('isolated API startup');
  const { dbInstance, resolveMongoDbName } = await import('../src/backend/persistence.ts');
  const { createApiApp } = await import('../src/backend/app.ts');
  check(resolveMongoDbName() === name);
  const storage = await dbInstance.initMongoStorage();
  check(storage.jsonFallbackDisabled && storage.mongoConnected && storage.mongoDbName === name && storage.storageEngine === 'mongodb');
  if (previous) check(storage.mongoLoadedFromAtlas);
  const server = createApiApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    async function workflow(founder, index) {
      const mark = value => { stages[index] = value; };
      const report = message => process.send({ pass: 'founder ' + (index + 1) + ' ' + message });
      const replay = previous?.[index];
      let token;
      async function api(path, body) {
        const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/v1/' + path, {
          method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(45000),
          headers: { 'Content-Type': 'application/json', ...(token && !path.startsWith('public/') ?
            { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body)
        });
        return readApi(r, path === 'decisions/extract');
      }
      const session = founder && !replay
        ? await api('auth/register', founder)
        : await api('auth/login', founder || { email: 'priya@medtech.in', passcode: env.FOUNDEROPS_ADMIN_PASSCODE });
      token = session.token;
      const { workspaceId, founderName } = session.user;
      check(token && workspaceId && (!replay || replay.workspaceId === workspaceId));
      const decision = async id => (await api('decisions')).find(d => d.id === id);
      if (researchMode) {
        if (replay) {
          mark('research restart and historical graph');
          check((await decision(replay.decisionId)).status === 'REVALIDATION');
          const graph = await api('monitor/graph?version=' + encodeURIComponent(replay.version));
          check(graph.nodes.some(n => n.id === replay.decisionId && n.status === 'APPROVED'));
          check((await api('research')).studies.some(s => s.id === replay.experiment));
          return replay;
        }
        mark('objective and live discovery');
        const queued = await api('research', {
          objective: 'Validate refrigerated fleet temperature monitoring software for UK cold chain hauliers. Test willingness to pay for a pilot. Research competitors and UK refrigerated freight operators.'
        });
        const { runResearchTick } = await import('../src/backend/worker.ts');
        const { researchCooldown } = await import('../src/backend/research.ts');
        let item;
        for (let attempt=1; attempt<=2; attempt++) {
          await runResearchTick();
          const result = await api('research');
          item = result.studies.find(s => s.study.jobId === queued.id);
          if (item) break;
          const job = result.jobs.find(j => j.id === queued.id);
          if (job?.status !== 'PENDING' || attempt===2) break;
          const wait = researchCooldown(job.error) || 4000;
          process.send({trace:'retrying persisted research job in ' + wait + 'ms'});
          await new Promise(resolve => setTimeout(resolve,wait));
        }
        if (!item) throw new VerificationFailure('research worker incomplete, see TRACE above');
        const d = await decision(item.decisionId);
        check(d.status === 'NEEDS REVIEW' && !d.acceptanceCriteria[0].currentCount);
        check(item.study.drafts.length && item.study.facts.some(f => f.kind === 'competitor'));
        check(item.study.facts.every(f => hash(f.excerpt) === f.excerptHash &&
          d.evidence.some(e => e.source === f.url && e.quote === f.excerpt && !e.accepted)));
        for (const fact of item.study.facts) {
          const buyer = item.study.drafts.some(draft=>draft.organization===fact.organization && draft.source===fact.url);
          if (fact.kind!=='competitor' && !(fact.kind==='prospect' && buyer)) continue;
          const url = new URL(fact.url);
          if (url.protocol!=='https:' || url.username || url.password) continue;
          // Only public labels and citation paths, never raw provider text or query tokens.
          const organization = /^[\p{L}\p{N} .,&()'’–-]{2,100}$/u.test(fact.organization) ? fact.organization : url.hostname;
          const citation = url.origin + url.pathname.replace(/[^/]{48,}/g,'[redacted]');
          const source = {kind:fact.kind,organization,citation,retrieved:fact.retrieved,excerptHash:fact.excerptHash};
          if (![env.GEMINI_API_KEY,env.TAVILY_API_KEY,env.MONGODB_URI].some(key=>key && JSON.stringify(source).includes(key)))
            process.send({source});
        }
        report('verified research and buyer qualification, excerpts ' + item.study.facts.length);
        mark('isolation and launch');
        const second = await api('auth/register', { founderName:'Control', email:secret()+'@example.org', password:secret() });
        token = second.token;
        check(!(await api('research')).studies.length && !(await api('decisions')).length);
        token = session.token;
        const link = await api('experiments/'+item.id+'/launch',{ founderSignature:founderName, snapshotVersion:d.versionHash });
        const grant = {authorize:true,token:link.interviewToken,version:d.versionHash};
        const route = 'research/'+item.id+'/authorize';
        const denied = await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/'+route,
          {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(grant)});
        check(denied.status === 401);
        check((await api(route,grant)).delivery === 'BLOCKED');
        report('unauthorized request rejected, email delivery BLOCKED');
        mark('consented adaptive interview');
        const path = 'public/interviews/'+link.interviewToken;
        let question = (await api(path)).initialQuestion;
        check(question === item.study.proposal.question);
        let step = 1;
        for (const answer of ['Our UK fleet logs refrigerated trailer temperatures manually.',
          'Manual checks take us two hours every day and cause missed temperature alerts.',
          'We are willing to pay $500 per month for a paid pilot of refrigerated fleet temperature monitoring.']) {
          const r = await api(path+'/response',{question,answer,consentGiven:true,step:++step});
          if (step <= 3) check(r.adaptiveSource === 'gemini' && r.nextQuestion && r.nextQuestion !== question);
          question = r.nextQuestion;
        }
        mark('interview completion and Gemini signal evaluation');
        await api(path+'/complete',{organizationName:'Synthetic test fleet'});
        mark('evaluation, judgment and withdrawal');
        const reviewed = await decision(d.id);
        check(reviewed.status === 'NEEDS REVIEW' && reviewed.acceptanceCriteria[0].status === 'PASS');
        check((await api('decisions/'+d.id+'/judgment',{actionType:'approve',expectedVersionHash:reviewed.versionHash})).status === 'APPROVED');
        const snapshot = (await api('monitor/graph')).snapshots[0];
        check((await api(path+'/withdraw',{})).success);
        check((await decision(d.id)).status === 'REVALIDATION');
        report('synthetic consented interview, approval and regression');
        return {workspaceId,decisionId:d.id,experiment:item.id,version:snapshot.version,hash:snapshot.hash};
      }
      async function verify(saved) {
        if (founder) {
          const decisions = await api('decisions');
          check(decisions.length === 3 && decisions.every(d => d.workspaceId === workspaceId));
          check(decisions.some(d => d.id === 'FUEL' && d.shortTitle === founderName + ' fuel study'));
          if (replay) {
            const other = previous[1 - index];
            const denied = await fetch('http://127.0.0.1:' + server.address().port + '/api/v1/decisions', {
              headers: { Authorization: 'Bearer ' + token, 'X-Workspace-ID': other.workspaceId }
            });
            check(denied.status === 403);
            check(!(await api('monitor/graph')).snapshots.some(s => s.hash === other.hash));
          }
        }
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
      let draft;
      if (!local) {
        mark('Gemini extraction');
        draft = await api('decisions/extract', {
          action: 'Launch a refrigerated freight dispatch pilot. Return three criteria. The first must require one signed paid pilot from one carrier (requiredThreshold=1).'
        });
        report('Gemini extraction, tokens ' + Number(draft._telemetry.usage?.total_tokens || 0));
      }
      mark('decision graph and exact evidence');
      for (const [id, shortTitle, dependentOn] of [['LOG', draft?.shortTitle ?? 'Freight pilot'], ['VAN', 'Lease vans', 'LOG'], ['FUEL', founderName + ' fuel study']]) {
        await api('decisions', { id, shortTitle, dependentOn, commitment: id === 'LOG' ? draft?.commitmentSummary : '',
          acceptanceCriteria: [{ id: 'AC-' + id, label: id === 'LOG' ? draft?.acceptanceCriteria[0].statement ?? 'One paid pilot' : 'One paid pilot', currentCount: 0,
            requiredCount: 1, status: 'UNKNOWN', causalSummary: 'Pending' }] });
      }
      mark('Gemini classification and ingestion');
      const excerpt = local ? 'The carrier is willing to pay $500 per month for a paid pilot.' : 'Our fleet director signed the refrigerated dispatch trial order and wired the deposit yesterday.';
      const evidence = await api('decisions/LOG/evidence', { excerpt, sourceContent: 'Notes: ' + excerpt,
        title: 'Carrier pilot', affects: 'AC-LOG' });
      const semantic = evidence.classification;
      if (local) check(semantic.source === 'deterministic' && semantic.classification === 'SUPPORTING');
      else check(semantic.source === 'gemini-hybrid' && semantic.aiCalls === 1 && semantic.classification === 'SUPPORTING');
      if (!local) report('Gemini classification, tokens ' + Number(semantic.tokens?.total || 0));
      check(evidence.provenance.verified && evidence.provenance.startOffset === 7 && evidence.provenance.excerptHash === hash(excerpt));
      const d = await decision('LOG');
      check(d.acceptanceCriteria[0].status === 'PASS' && d.status === 'NEEDS REVIEW');
      mark('authenticated approval and launch');
      check((await api('decisions/LOG/judgment', { actionType: 'approve', expectedVersionHash: d.versionHash })).status === 'APPROVED');
      const snapshot = (await api('monitor/graph')).snapshots[0];
      const saved = { workspaceId, version: snapshot.version, hash: snapshot.hash, unaffected: (await decision('FUEL')).versionHash };
      const exp = await api('experiments', { linkedDecisionId: 'LOG', linkedCriterionId: 'AC-LOG',
        title: 'Carrier interview', description: 'Dispatch validation', successCriteria: 'One paid pilot' });
      saved.experiment = exp.id;
      const link = await api('experiments/' + exp.id + '/launch', {
        founderSignature: founderName, snapshotVersion: (await decision('LOG')).versionHash });
      report('exact provenance, separate founder approval and signed launch');
      mark('consented adaptive interview');
      const path = 'public/interviews/' + link.interviewToken;
      await api(path);
      let question = 'How do you dispatch refrigerated freight?';
      let step = 1;
      for (const answer of ['We call each driver manually to check the temperature.', 'We lose two hours per shift.',
        'We are willing to pay $500 per month for a paid pilot.']) {
        const r = await api(path + '/response', { question, answer, consentGiven: true, step: ++step });
        if (step <= 3) check(r.adaptiveSource === (local ? 'contextual' : 'gemini') && r.nextQuestion && r.nextQuestion !== question);
        question = r.nextQuestion;
      }
      check((await api(path + '/complete', { organizationName: 'Test Freight' })).status === 'COMPLETED');
      report(local ? 'contextual interview completed' : 'two Gemini follow-ups and completion');
      mark('participant and evidence withdrawal');
      check((await api(path + '/withdraw', {})).success);
      check((await decision('LOG')).evidence.some(e => e.status === 'WITHDRAWN'));
      await api('decisions/LOG/evidence/' + evidence.evidenceId + '/reclassify', { status: 'WITHDRAWN' });
      return await verify(saved);
    }
    // Keep all requests in the same service instance. Wait for both before cleanup.
    const runs = await Promise.allSettled(founders.map(workflow));
    const failures = runs.flatMap((run, i) => run.status === 'rejected'
      ? ['founder ' + (i + 1) + ' ' + stages[i] + ': ' + failureLabel(run.reason)] : []);
    if (failures.length) throw new VerificationFailure(failures.join(' | '));
    return runs.map(r => r.value);
  } finally {
    server.close();
    await dbInstance.closeMongo();
  }
}

if (!env.MONGODB_URI || (!local && !env.GEMINI_API_KEY) || !/^fo_e2e_[a-f0-9]{24}$/.test(name || '')) {
  console.error('BLOCKED: require MONGODB_URI, GEMINI_API_KEY and fo_e2e_ plus 24 lowercase hex digits');
  process.exitCode = 2;
} else if (process.send) {
  process.once('message', async ({ replay, founders }) => {
    try {
      const result = await application(replay, founders);
      process.send({ result }, () => process.exit(0));
    } catch (error) {
      process.send({ failure: failureLabel(error) }, () => process.exit(1));
    }
  });
} else {
  console.log('Mode:', researchMode ? 'live research with synthetic interview' : local ? 'local deterministic' : multi ? 'live two founders' : 'live single founder');
  supervise().catch(err => {
    const blocked = [13, 18].includes(err.code) || err.name === 'MongoServerSelectionError';
    console.error(blocked ? 'BLOCKED' : 'FAIL', err instanceof VerificationFailure ? err.message : stage);
    process.exitCode = blocked ? 2 : 1;
  });
}
