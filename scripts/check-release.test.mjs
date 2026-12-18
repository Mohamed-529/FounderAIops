import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';

test('release preflight rejects unsafe or incomplete configuration without leaking values', () => {
  const env = {
    NODE_ENV: 'production',
    DOTENV_CONFIG_PATH: '__no_dotenv_for_release_test__',
    APP_URL: 'https://example.org',
    MONGODB_URI: 'mongodb+srv://user:' + randomUUID() + '@example.mongodb.net/tenant',
    SESSION_SECRET: randomUUID(),
    GEMINI_API_KEY: randomUUID(),
    FOUNDEROPS_JUDGE_PASSCODE: randomUUID(),
    FOUNDEROPS_ADMIN_PASSCODE: randomUUID(),
  };
  function run(extra) {
    const result = spawnSync(process.execPath, ['scripts/check-release.mjs'], {
      encoding: 'utf8',
      env: { ...env, ...extra },
    });
    for (const value of Object.values(env).filter((s) => s.length > 24))
      assert.ok(!(result.stdout + result.stderr).includes(value));
    return result.status;
  }
  assert.equal(run({}), existsSync('dist/index.html') ? 0 : 2);
  for (const invalid of [
    { APP_URL: 'http://example.org' },
    { SESSION_SECRET: env.FOUNDEROPS_JUDGE_PASSCODE },
    { FOUNDEROPS_JUDGE_PASSCODE: '' },
    { MONGODB_DB_NAME: 'fo_e2e_temporary' },
    { NODE_ENV: 'development' },
    { NODE_ENV: ' production ' },
    { MONGODB_URI: 'mongodb://localhost:27017/db' },
    { FOUNDEROPS_AI_GLOBAL_PER_DAY: '-2' },
  ])
    assert.equal(run(invalid), 2);
});
