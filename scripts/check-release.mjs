// Read-only operator preflight. Never initialize persistence or contact a provider here.
import 'dotenv/config';
import { existsSync } from 'node:fs';
import { validateProductionReadiness } from '../src/backend/env.ts';

const env = process.env;
const report = validateProductionReadiness();
const issues = [...report.blockers];
if (env.NODE_ENV !== 'production') issues.push('NODE_ENV must be production.');
if (!existsSync(new URL('../dist/index.html', import.meta.url))) issues.push('Build the production bundle first.');
try {
  const uri = new URL(env.MONGODB_URI);
  if (uri.protocol !== 'mongodb+srv:' || !uri.hostname.endsWith('.mongodb.net') || !uri.username || !uri.password)
    throw Error();
  const db = env.MONGODB_DB_NAME?.trim() || decodeURIComponent(uri.pathname.slice(1));
  if (!db || Buffer.byteLength(db) > 63 || /[\/. "$*\0<>:|?\\]/.test(db) || /^fo_(test|e2e)_/.test(db))
    throw Error();
} catch {
  issues.push('Configure an Atlas SRV URI and explicit non-test database.');
}
const judge = env.FOUNDEROPS_JUDGE_PASSCODE?.trim();
const admin = env.FOUNDEROPS_ADMIN_PASSCODE?.trim();
const session = env.SESSION_SECRET?.trim();
if (!judge || judge.length < 12 || judge.length > 128 || judge !== env.FOUNDEROPS_JUDGE_PASSCODE)
  issues.push('Set a judge passcode of 12–128 characters without surrounding whitespace.');
if (new Set([admin, session, judge]).size !== 3) issues.push('Use distinct judge, admin and session secrets.');
for (const key of ['FOUNDEROPS_AI_PER_DAY', 'FOUNDEROPS_AI_GLOBAL_PER_DAY']) {
  const value = env[key];
  if (value !== undefined && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1))
    issues.push(key + ' must be a positive integer for live research.');
}
if (issues.length) {
  for (const issue of issues) console.error('BLOCKED', issue);
  process.exitCode = 2;
} else {
  console.log(
    'PASS static release configuration only. Atlas, Gemini, billing and judge access require live checks.',
  );
}
