import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generationBody,
  planSchema,
  analysisSchema,
  providerLabel,
  retryDelay,
  searchMode,
} from '../src/backend/research.ts';

test('production plan and analysis use structured generateContent requests, without grounding tools', () => {
  for (const [contract, fields] of [
    [
      planSchema,
      ['industry', 'geography', 'budget', 'constraints', 'profile', 'marketQuery', 'customerQuery', 'gapQuery'],
    ],
    [analysisSchema, ['facts', 'uncertainty']],
  ]) {
    const body = generationBody('Check request contract', contract);
    assert.equal(body.tools, undefined);
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    const schema = body.generationConfig.responseJsonSchema;
    assert.deepEqual(schema.required, fields);
    assert.equal(schema.additionalProperties, false);
    assert.equal(schema.$schema, undefined);
    if (contract === analysisSchema) {
      assert.equal(schema.properties.facts.items.properties.page.type, 'integer');
      assert.ok(schema.properties.facts.items.required.includes('excerpt'));
      assert.equal(schema.properties.facts.maxItems, 12);
    }
  }
  assert.deepEqual(generationBody('grounding').tools, [{ google_search: {} }]);
});

test('a 503 identifies the specific operation and transient attempts are bounded', () => {
  const operations = ['planning', 'discovery', 'tavily', 'fallback', 'analysis', 'experiment', 'evaluation'];
  const labels = operations.map((op) => providerLabel(op, 503, 1));
  assert.equal(new Set(labels).size, operations.length);
  for (const label of labels) assert.match(label, /attempt 1 HTTP 503 UNAVAILABLE$/);
  assert.match(labels[0], /planning Gemini generateContent/);
  assert.match(labels[3], /fallback Tavily search/);
  assert.deepEqual(
    [1, 2, 3].map((n) => retryDelay(503, n)),
    [1000, 2000, 0],
  );
  for (const code of [400, 401, 403, 404, 429]) assert.equal(retryDelay(code, 1), 0);
});

test('search configuration is explicit and invalid modes fail closed', () => {
  const before = process.env.FOUNDEROPS_SEARCH_MODE;
  try {
    delete process.env.FOUNDEROPS_SEARCH_MODE;
    assert.equal(searchMode(), 'google-first');
    process.env.FOUNDEROPS_SEARCH_MODE = 'tavily-first';
    assert.equal(searchMode(), 'tavily-first');
    process.env.FOUNDEROPS_SEARCH_MODE = 'invalid';
    assert.throws(searchMode, /Invalid FOUNDEROPS_SEARCH_MODE/);
  } finally {
    if (before === undefined) delete process.env.FOUNDEROPS_SEARCH_MODE;
    else process.env.FOUNDEROPS_SEARCH_MODE = before;
  }
});
