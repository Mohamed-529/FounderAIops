import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generationBody,
  discoveryRequest,
  planSchema,
  analysisSchema,
  providerLabel,
  retryDelay,
  researchCooldown,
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
      assert.ok(schema.properties.facts.items.required.includes('passageId'));
      assert.ok(!schema.properties.facts.items.properties.excerpt);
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
    [5000, 10000, 0],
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

test('passage identifiers bind exact source text and cannot cross pages', async () => {
  const { passages, resolveSelections, hash, mergeAnalysis } = await import('../src/backend/research.ts');
  const { readFileSync } = await import('node:fs');
  const pages = ['README.md', 'docs/PRODUCT_SPEC.md'].map((file) => {
    const content = readFileSync(new URL('../' + file, import.meta.url), 'utf8')
      .replace(/\s+/g, ' ')
      .slice(0, 5000);
    return {
      url: 'https://github.com/Mohamed-529/FounderAIops/blob/main/' + file,
      content,
      hash: hash(content),
      retrieved: new Date().toISOString(),
    };
  });
  const selections = pages.map(({ content }, page) => {
    const rows = passages(content, page);
    assert.ok(rows.every((r) => content.includes(r.text) && r.text.length >= 24 && r.text.length <= 420));
    const passageId = rows.find((r) => r.text.includes('FounderOps')).passageId;
    return {
      page,
      passageId,
      organization: 'FounderOps',
      kind: 'problem',
      stance: 'context',
      fitTerm: 'FounderOps',
      relevance: 'documentation',
    };
  });
  const select = (...facts) => resolveSelections({ facts, uncertainty: 'contract test' }, pages);
  const first = select(selections[0]);
  assert.equal(resolveSelections({ facts: selections, uncertainty: 'new pages only' }, pages, 1).facts.length, 1);
  assert.equal(first.facts.length, 1);
  const fact = first.facts[0];
  assert.equal(fact.excerptHash, hash(fact.excerpt));
  assert.equal(fact.excerpt, pages[0].content.slice(fact.offset, fact.offset + fact.excerpt.length));
  assert.equal(
    select({ ...selections[0], page: 1 }, { ...selections[0], fitTerm: 'missing-term-123456' }).facts.length,
    0,
  );
  assert.deepEqual(mergeAnalysis(first, select()).facts, first.facts);
  const merged = mergeAnalysis(first, select(...selections));
  assert.equal(merged.facts.length, 2);
  assert.equal(merged.facts[1].url, pages[1].url);
});

test('missing buyers redirect the gap search and recovery to new operator sites', () => {
  const plan = {
    marketQuery: 'monitoring vendors',
    customerQuery: 'UK refrigerated haulage',
    gapQuery: 'monitoring prices',
    profile: 'cold chain carriers',
    geography: 'UK',
  };
  const pages = [{ url: 'https://www.vendor.example/products' }, { url: 'https://vendor.example/' }];
  assert.equal(discoveryRequest(plan, 1, 'gaps', pages).query, plan.customerQuery);
  const targeted = discoveryRequest(plan, 2, 'buyer', pages);
  assert.match(targeted.query, /UK cold chain carriers/);
  assert.deepEqual(targeted.excluded, ['vendor.example']);
  pages.push({ url: 'https://directory.example/list' });
  const retry = discoveryRequest(plan, 3, 'buyer', pages);
  assert.notEqual(retry.query, targeted.query);
  assert.match(retry.query, /UK refrigerated haulage/);
  assert.deepEqual(retry.excluded, ['vendor.example', 'directory.example']);
  assert.match(discoveryRequest(plan, 2, 'vendor', pages).query, /monitoring vendors/);
  assert.equal(discoveryRequest(plan, 2, 'gaps', pages).query, plan.gapQuery);
});

test('503 respects bounded Retry-After and durable cooldown without blocking unrelated jobs', () => {
  const now = Date.UTC(2026, 0, 1);
  assert.equal(retryDelay(503, 1, '20'), 20000);
  assert.equal(retryDelay(503, 2, new Date(now + 18000).toUTCString(), now), 18000);
  assert.equal(retryDelay(503, 1, '900'), 30000);
  assert.equal(retryDelay(503, 1, 'invalid'), 5000);
  assert.equal(retryDelay(503, 3, '20'), 0);
  const label = providerLabel('analysis', 503, 3);
  const stamp = new Date(now).toISOString();
  assert.equal(researchCooldown(label), 30000);
  assert.equal(researchCooldown(label, stamp, now + 7000), 23000);
  assert.equal(researchCooldown(label, stamp, now + 30000), 0);
  assert.equal(researchCooldown('Insufficient evidence', stamp, now), 0);
});
