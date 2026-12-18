// Isolated production-mode smoke test. The generated model key is deliberately unusable.
// No application routes that call a provider are exercised.
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { MongoClient } from 'mongodb';
import { chromium } from '@playwright/test';

const port = process.env.FOUNDEROPS_LOCAL_TEST_MONGO_PORT;
if (!/^\d{4,5}$/.test(port || '') || Number(port) > 65535) {
  console.error('BLOCKED set FOUNDEROPS_LOCAL_TEST_MONGO_PORT for disposable loopback MongoDB');
  process.exit(2);
}
const name = 'fo_test_' + randomUUID().replaceAll('-', '').slice(0, 24);
const uri = 'mongodb://127.0.0.1:' + port;
const secret = randomUUID();
Object.assign(process.env, {
  NODE_ENV: 'production',
  MONGODB_URI: uri,
  MONGODB_DB_NAME: name,
  FOUNDEROPS_DISABLE_JSON_FALLBACK: '1',
  GEMINI_API_KEY: randomUUID(),
  TAVILY_API_KEY: '',
  APP_URL: 'https://judge.example.invalid',
  SESSION_SECRET: randomUUID(),
  FOUNDEROPS_ADMIN_PASSCODE: randomUUID(),
  FOUNDEROPS_JUDGE_PASSCODE: secret,
  FOUNDEROPS_AI_PER_DAY: '0',
  FOUNDEROPS_AI_GLOBAL_PER_DAY: '0',
});
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
const db = client.db(name);
const owner = randomUUID();
let owned = false,
  server,
  browser,
  store;
try {
  assert.deepEqual(await db.listCollections().toArray(), []);
  await db.createCollection('verification_owner');
  await db.collection('verification_owner').insertOne({ _id: owner });
  owned = true;
  const { dbInstance } = await import('../src/backend/persistence.ts');
  store = dbInstance;
  const storage = await store.initMongoStorage();
  assert.ok(storage.mongoConnected && storage.jsonFallbackDisabled && storage.mongoDbName === name);
  const { assertProductionReadyOrThrow } = await import('../src/backend/env.ts');
  assertProductionReadyOrThrow(storage);
  const { createApiApp } = await import('../src/backend/app.ts');
  const express = (await import('express')).default;
  const app = createApiApp();
  app.use(express.static('dist'));
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const ready = await fetch(origin + '/api/ready');
  const body = await ready.json();
  assert.ok(ready.ok && body.mode === 'production' && body.ready && body.readiness.storageReady);
  console.log('PASS local production-mode readiness with loopback MongoDB. Gemini and Atlas unverified.');
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  const page = await context.newPage();
  await page.goto(origin + '/?signin');
  await page.getByLabel('Workspace email').fill('judge@founderops.invalid');
  await page.getByLabel('Password or passcode').fill(secret);
  const login = page.waitForResponse((r) => r.url().endsWith('/api/v1/auth/login'));
  await page.getByRole('button', { name: 'Sign in' }).click();
  const session = await (await login).json();
  assert.equal(session.user?.workspaceId, 'ws-judge');
  await page.getByText('DEC-01').first().waitFor({ state: 'visible' });
  const denied = await fetch(origin + '/api/v1/research', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + session.token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ objective: 'Denied demo research' }),
  });
  assert.equal(denied.status, 403);
  console.log('PASS private Chromium judge login, isolated fixture visible, external research denied');
} finally {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
  await store?.closeMongo();
  try {
    if (owned && (await db.collection('verification_owner').findOne({ _id: owner }))) {
      assert.ok(await db.dropDatabase());
      console.log('PASS owned loopback test database removed');
    }
  } finally {
    await client.close();
  }
}
