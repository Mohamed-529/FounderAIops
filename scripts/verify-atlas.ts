// Explicit live check. Never use the database named in the URI or a local JSON store.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { MongoClient } from 'mongodb';
import type { AppDatabase, StoredGraphSnapshot } from '../src/backend/persistence.ts';

async function verify() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Missing MONGODB_URI');
  const name = 'founderops_check_' + randomUUID().replaceAll('-', '').slice(0, 20);
  process.env.MONGODB_DB_NAME = name;
  process.env.FOUNDEROPS_DISABLE_JSON_FALLBACK = '1';
  process.env.FOUNDEROPS_MAX_BSON_BYTES = '196608';
  const { dbInstance, PersistentDatabase, computeDecisionVersionHash, resolveMongoDbName, verifySnapshot } =
    await import('../src/backend/persistence.ts');
  const { createApiApp } = await import('../src/backend/app.ts');
  const { issueSessionToken } = await import('../src/backend/auth.ts');
  const { runWorkerTick } = await import('../src/backend/worker.ts');
  assert.equal(resolveMongoDbName(), name);
  const reader = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, readConcern: { level: 'majority' } });
  const isolated = reader.db(name);
  const writer = new PersistentDatabase();
  const server = createApiApp().listen(0, '127.0.0.1');
  let owned = false;
  try {
    await once(server, 'listening');
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    await reader.connect();
    assert.equal((await isolated.listCollections().toArray()).length, 0);
    owned = true;
    console.log('Isolated verification database', name);
    assert.ok((await dbInstance.initMongoStorage()).mongoConnected);
    const workspaceId = 'ws-dental-demo-01';
    const decision = () => dbInstance.getDb().decisions.find(d => d.id === 'DEC-01')!;
    dbInstance.commit(db => {
      const d = db.decisions.find(x => x.id === 'DEC-01')!;
      d.status = 'NEEDS REVIEW';
      for (const c of d.acceptanceCriteria) {
        c.currentCount = c.requiredCount;
        c.status = 'PASS';
      }
    });
    await dbInstance.awaitDurableCommit();
    const expectedVersionHash = computeDecisionVersionHash(decision());
    assert.ok((await writer.initMongoStorage()).mongoLoadedFromAtlas);
    writer.commit(db => {
      const d = db.decisions.find(x => x.id === 'DEC-01')!;
      d.status = 'REVALIDATION';
      d.acceptanceCriteria[0].status = 'FAIL';
      d.acceptanceCriteria[0].currentCount = 0;
    });
    await writer.awaitDurableCommit();
    const token = issueSessionToken({ workspaceId, userId: 'usr-aarav-01', email: 'aarav@dentalops.in',
      founderName: 'Test', demoMode: false, role: 'founder' });
    const res = await fetch('http://127.0.0.1:' + addr.port + '/api/v1/decisions/DEC-01/judgment', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ actionType: 'approve', expectedVersionHash }),
    });
    assert.equal(res.status, 409);
    const primary = isolated.collection<{_id: string; state: AppDatabase}>('app_state');
    const saved = await primary.findOne({ _id: 'primary' });
    assert.equal(saved?.state.approvalSnapshots.length, 0);
    assert.equal(saved?.state.decisions.find(d => d.id === 'DEC-01')?.status, 'REVALIDATION');
    for (let i = 0; i < 15; i++) {
      if (i === 8) {
        await writer.closeMongo();
        assert.ok((await writer.initMongoStorage()).mongoLoadedFromAtlas);
      }
      writer.commit(db => { db.decisions[0].subtitle = 'Update ' + i + ' detail'.repeat(120); });
      await writer.awaitDurableCommit();
    }
    const records = await isolated.collection('graph_snapshots').find<StoredGraphSnapshot>({ workspaceId }, { projection: { _id: 0 } }).toArray();
    assert.ok(records.length >= 16);
    assert.ok(records.length > (await primary.findOne({ _id: 'primary' }))!.state.graphSnapshots.length);
    assert.equal(new Set(records.map(r => r.version)).size, records.length);
    for (const r of records) assert.ok(verifySnapshot(r));

    // Verify durable background job lease recovery & autonomous expiry persistence across restart
    const expiredAt = new Date(Date.now() - 60_000).toISOString();
    const staleJobId = 'JOB-ATLAS-VERIFY-STALE';
    await dbInstance.closeMongo();
    assert.ok((await dbInstance.initMongoStorage()).mongoLoadedFromAtlas);
    dbInstance.commit(db => {
      const dec = db.decisions.find(d => d.id === 'DEC-03')!;
      const ev = dec.evidence.find(e => e.accepted && e.status === 'VERIFIED')!;
      ev.expiresAt = expiredAt;
      db.jobs.push({
        id: staleJobId,
        workspaceId,
        jobType: 'EXPIRY',
        status: 'RUNNING',
        attempts: 1,
        maxAttempts: 3,
        leaseExpiresAt: expiredAt,
        payload: {},
        createdAt: expiredAt,
        updatedAt: expiredAt,
      });
    });
    await dbInstance.awaitDurableCommit();
    await dbInstance.closeMongo();
    assert.ok((await dbInstance.initMongoStorage()).mongoLoadedFromAtlas);
    const processed = await runWorkerTick(Date.now());
    assert.ok(processed >= 1);
    const afterJob = await primary.findOne({ _id: 'primary' });
    const recoveredJob = afterJob?.state.jobs.find(j => j.id === staleJobId);
    assert.equal(recoveredJob?.status, 'COMPLETED');
    assert.equal(recoveredJob?.attempts, 2);
  } finally {
    server.close();
    await Promise.all([writer.closeMongo(), dbInstance.closeMongo()]);
    try {
      if (owned) {
        try {
          await isolated.dropDatabase();
        } catch (cleanupErr: unknown) {
          const code =
            cleanupErr && typeof cleanupErr === 'object' && 'codeName' in cleanupErr
              ? String((cleanupErr as { codeName?: unknown }).codeName)
              : cleanupErr instanceof Error
                ? cleanupErr.name
                : 'CleanupError';
          console.warn(`Cleanup pending: could not drop temporary database ${name} (${code}).`);
        }
      }
    } finally {
      await reader.close();
    }
  }
}
verify().then(() => console.log('PASS: stale approval, restart recovery, unique snapshots & background jobs verified'), err => {
  console.error('Atlas check did not pass:', err.code ?? err.name);
  process.exitCode = 1;
});
