import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  calculateStateBsonBytes,
  dbInstance,
  DocumentSizeLimitError,
  PersistentDatabase,
  redactMongoSecrets,
  resolveMongoDbName,
  verifyAuditChain,
  verifySnapshot,
} from '../persistence.ts';
import { issueSessionToken, verifySessionToken } from '../auth.ts';
import { createApiApp } from '../app.ts';

test('Atlas isolation guard — resolveMongoDbName honors explicit override, URI path, default, and rejects illegal names', () => {
  assert.equal(
    resolveMongoDbName('mongodb+srv://u:p@cluster0.example.mongodb.net/founderops?retryWrites=true', 'founderops_verify_iso'),
    'founderops_verify_iso'
  );
  assert.equal(
    resolveMongoDbName('mongodb+srv://u:p@cluster0.example.mongodb.net/custom_tenant_db?w=majority', ''),
    'custom_tenant_db'
  );
  assert.equal(
    resolveMongoDbName('mongodb+srv://u:p@cluster0.example.mongodb.net/?w=majority', undefined),
    'founderops'
  );
  assert.throws(() => resolveMongoDbName(undefined, 'bad/db.name'), /Invalid MongoDB database name/);
  assert.throws(() => resolveMongoDbName(undefined, 'bad db space'), /Invalid MongoDB database name/);
});

test('Atlas credential hygiene — redactMongoSecrets scrubs SRV and standard connection strings', () => {
  const raw =
    'MongoServerError: failed connecting to mongodb+srv://founderAdmin:SuperSecretPass123@cluster0.abcde.mongodb.net/founderops?retryWrites=true';
  const scrubbed = redactMongoSecrets(raw);
  assert.equal(scrubbed.includes('SuperSecretPass123'), false);
  assert.equal(scrubbed.includes('founderAdmin'), false);
  assert.ok(scrubbed.includes('[REDACTED_MONGODB_URI]'));
});

test('No-JSON-fallback mode — NODE_ENV=production never creates or reads local JSON store on load, commit, or save', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const nonExistentStore = path.join(os.tmpdir(), `founderops-no-json-${process.pid}-${Date.now()}.json`);
  try {
    process.env.NODE_ENV = 'production';
    const isolated = new PersistentDatabase(nonExistentStore);
    assert.equal(fs.existsSync(nonExistentStore), false, 'Constructor load() must not write JSON in production');
    isolated.commit((db) => {
      db.decisions[0]!.subtitle = 'Updated in memory without JSON fallback';
    });
    isolated.save(isolated.getDb());
    assert.equal(fs.existsSync(nonExistentStore), false, 'commit()/save() must not write JSON in production');
    assert.equal(isolated.getStorageStatus().jsonFallbackDisabled, true);
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    fs.rmSync(nonExistentStore, { force: true });
  }
});

test('Audit chain integrity — per-workspace SHA-256 chain verifies intact history, detects tampering, and exposes /api/v1/audit/verify', async () => {
  const tmpStore = path.join(os.tmpdir(), `founderops-audit-chain-${process.pid}-${Date.now()}.json`);
  const prevStore = dbInstance.getStoreFile();
  dbInstance.useStoreFile(tmpStore);
  dbInstance.reset();

  const app = createApiApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const token = issueSessionToken({
    userId: 'usr-aarav-01',
    email: 'aarav@dentalops.in',
    founderName: 'Aarav Mehta',
    workspaceId: 'ws-dental-demo-01',
    role: 'founder',
    demoMode: true,
  });

  try {
    const createRes = await fetch(`${baseUrl}/api/v1/decisions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        id: 'AUD-CHAIN-DEC-01',
        shortTitle: 'Audit chain integrity verification decision',
        budget: 75000,
        timeline: '2 weeks',
      }),
    });
    assert.equal(createRes.status, 201);

    const verifyRes = await fetch(`${baseUrl}/api/v1/audit/verify`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(verifyRes.status, 200);
    const verifyBody = (await verifyRes.json()) as { valid: boolean; checked: number; headSeq: number };
    assert.equal(verifyBody.valid, true);
    assert.ok(verifyBody.checked >= 4);
    assert.equal(verifyBody.headSeq, verifyBody.checked);

    const events = dbInstance.getDb().auditEvents.filter((a) => a.workspaceId === 'ws-dental-demo-01');
    const tampered = events.map((e, idx) => (idx === 1 ? { ...e, actor: 'Tampered Actor' } : e));
    const tamperCheck = verifyAuditChain(tampered, 'ws-dental-demo-01');
    assert.equal(tamperCheck.valid, false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    dbInstance.useStoreFile(prevStore);
    fs.rmSync(tmpStore, { force: true });
  }
});

test('BSON document size guard — rejects >16MB state mutations with atomic rollback and compacts history under configured envelope', () => {
  const tmpStore = path.join(os.tmpdir(), `founderops-bson-guard-${process.pid}-${Date.now()}.json`);
  const prevBsonCap = process.env.FOUNDEROPS_MAX_BSON_BYTES;
  const iso = new PersistentDatabase(tmpStore);

  try {
    const countBefore = iso.getDb().decisions.length;
    assert.throws(
      () => {
        iso.commit((db) => {
          db.decisions.unshift({
            ...db.decisions[0]!,
            id: 'DEC-OVER-16MB',
            commitment: 'Z'.repeat(16 * 1024 * 1024),
          });
        });
      },
      (err: unknown) => err instanceof DocumentSizeLimitError && err.statusCode === 413
    );
    assert.equal(iso.getDb().decisions.length, countBefore, 'Failed oversized BSON commit must roll back atomically');

    process.env.FOUNDEROPS_MAX_BSON_BYTES = '98304'; // 96 KB envelope
    for (let i = 1; i <= 15; i++) {
      iso.commit((db) => {
        db.decisions[0]!.subtitle = `Revision ${i} ${'detail '.repeat(80)}`;
        db.auditEvents.unshift({
          id: `AUD-COMPACT-${i}`,
          workspaceId: 'ws-dental-demo-01',
          action: 'DECISION_UPDATED',
          meta: `Compaction step ${i}`,
          timestamp: new Date().toISOString(),
          actor: 'System',
        });
      });
    }
    const finalBytes = calculateStateBsonBytes(iso.getDb());
    assert.ok(finalBytes <= 98304, `Expected compacted BSON size (${finalBytes}) <= 98304`);
    const auditVerification = verifyAuditChain(
      iso.getDb().auditEvents,
      'ws-dental-demo-01',
      iso.getDb().auditChainAnchors
    );
    assert.equal(auditVerification.valid, true);
  } finally {
    if (prevBsonCap === undefined) delete process.env.FOUNDEROPS_MAX_BSON_BYTES;
    else process.env.FOUNDEROPS_MAX_BSON_BYTES = prevBsonCap;
    fs.rmSync(tmpStore, { force: true });
  }
});

test('Dynamic SESSION_SECRET signing — tokens remain verifiable across runtime secret binding and reject mismatched secrets', () => {
  const prevSecret = process.env.SESSION_SECRET;
  try {
    process.env.SESSION_SECRET = 'atlas-verification-signing-secret-01-valid';
    const tok = issueSessionToken({
      userId: 'usr-aarav-01',
      email: 'aarav@dentalops.in',
      founderName: 'Aarav Mehta',
      workspaceId: 'ws-dental-demo-01',
      role: 'founder',
      demoMode: false,
    });
    assert.equal(verifySessionToken(tok).valid, true);

    process.env.SESSION_SECRET = 'different-rotated-signing-secret-02-valid';
    assert.equal(verifySessionToken(tok).valid, false);
  } finally {
    if (prevSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prevSecret;
  }
});

test('BSON $setOnInsert canonical snapshot verification — preserves SHA-256 verification across lexicographical top-level key reordering while rejecting tampering', () => {
  const tmpStore = path.join(os.tmpdir(), `founderops-snap-order-${process.pid}-${Date.now()}.json`);
  const iso = new PersistentDatabase(tmpStore);
  try {
    const snap = iso.getDb().graphSnapshots[0]!;
    assert.equal(verifySnapshot(snap), true);
    const reordered = Object.fromEntries(
      Object.entries(snap).sort(([a], [b]) => a.localeCompare(b))
    ) as typeof snap;
    assert.equal(verifySnapshot(reordered), true);
    assert.equal(verifySnapshot({ ...reordered, description: 'tampered' }), false);
    assert.equal(verifySnapshot({ ...reordered, extraInjectedField: 1 } as unknown as typeof snap), false);
  } finally {
    fs.rmSync(tmpStore, { force: true });
  }
});
