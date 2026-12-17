import test from 'node:test';
import assert from 'node:assert/strict';
import { readApi, failureLabel } from './combined-diagnostics.mjs';

test('concurrent failures retain distinct diagnostics without provider or schema content', async () => {
  const cases = [
    [500, 'RESOURCE_EXHAUSTED secret', 'HTTP 500 provider category=RESOURCE_EXHAUSTED'],
    [502, 'Model output failed strict schema validation.', 'HTTP 502 model schema validation failed, issues=1'],
    [504, 'Gemini extraction timed out after 25000ms.', 'HTTP 504 Gemini extraction timeout (25000ms)'],
    [429, 'secret', 'HTTP 429 application rate or quota limit'],
    [500, 'secret', 'HTTP 500 provider category=unknown'],
  ];
  const results = await Promise.allSettled(cases.map(([status, error]) =>
    readApi(Response.json({ error, issues: ['secret'] }, { status }), true)));
  assert.deepEqual(results.map(r => failureLabel(r.reason)), cases.map(c => c[2]));
  assert.equal(failureLabel(new Error('secret')), 'unexpected workflow error');
  assert.equal(failureLabel(new DOMException('secret', 'TimeoutError')), 'client timeout (45000ms)');
});

test('only first criterion with numeric threshold one satisfies the extraction fixture', async () => {
  const draft = { _telemetry: { model: 'gemini-test' }, assumptions: [{}, {}],
    acceptanceCriteria: [2, 1, 1].map(requiredThreshold => ({ requiredThreshold })) };
  const extract = () => readApi(Response.json(draft), true);
  await assert.rejects(extract(), /HTTP 200 assertion failed: acceptanceCriteria\[0\].requiredThreshold expected 1, actual 2/);
  draft.acceptanceCriteria[0].requiredThreshold = '1';
  await assert.rejects(extract(), /missing or invalid/);
  draft.acceptanceCriteria[0].requiredThreshold = 1;
  assert.deepEqual(await extract(), draft);
  draft.acceptanceCriteria.pop();
  await assert.rejects(extract(), /expected three acceptance criteria/);
});
