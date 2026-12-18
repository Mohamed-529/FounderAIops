# FounderOps RE-05 through RE-08

Base main `aa708b5`. **Local release candidate PASS. Live release BLOCKED.** No deployment, paid activation or outbound email. No customer database was used. Local tests used Node 24.22.3, npm 11.19.1, disposable MongoDB on loopback, and Chromium. The earlier owner-run Gemini extraction and Atlas evidence predates this research workflow.

## Phase evidence

| Phase | Result | Scope and changed files |
|---|---|---|
| RE-05 | PASS local audit and corrections | Traced the objective and durable job through source retrieval, qualification, signed study, interview, decision and withdrawal. Fixed validation, retry, attribution and negation in `src/backend/research.ts`, `src/backend/agent.ts`, `src/backend/classifier.ts`, `src/backend/persistence.ts`. |
| RE-06 | PASS local integration | Connected current authorization, replacement links, assumption status, interview-only counting and participant progress in `src/backend/app.ts`, `src/backend/experiments.ts`, `src/components/ResearchPanel.tsx`, `src/views/PublicCustomerInterviewView.tsx`. |
| RE-07 | PASS local regression | Added cases in `src/backend/__tests__/research.test.ts` and `e2e/founderops.spec.ts`. See commands and results below. |
| RE-08 | PASS preparation and loopback smoke. BLOCKED live | Repaired `package-lock.json`, updated `package.json` and `README.md`, added `scripts/check-release.mjs`, `scripts/check-release.test.mjs`, `scripts/verify-judge-local.mjs` and this report. |
| Live research, discovery, buyer relevance, Gemini interviews and Atlas replay | BLOCKED | `node --import tsx scripts/verify-combined.mjs --research` returned exit 2 before connecting. No Gemini, Atlas or Tavily credentials were configured here. No claims about real competitors, buyer demand, deliverability or model quality. |

## Connected workflow and failure handling

1. **Command Center.** A private founder submits a public-safe objective. Workspace-scoped deduplication and quota reservation precede planning. On final lease expiry the previous key and temporary pages are released, so a retry can create a fresh job.
2. **Sources.** Validate grounded HTTPS URLs. When retrieval yields no pages, try the configured basic Tavily fallback within the existing quota, then use the bounded retry. Empty page checkpoints no longer cause a retry to skip retrieval. The tests simulate provider responses, including outage, cancellation and malformed citations.
3. **Decisions.** Exact normalized excerpts, offsets and hashes support a hypothesis. Qualification excludes normalized competitor names and matching or nested competitor hosts. A website match is a heuristic. Verify organization identity, quoted claims, geographic fit and contact channels before relying on them. Web excerpts, manual notes and unrelated studies cannot satisfy the research interview counter.
4. **Experiments.** Founder launch stores the reviewed version. Outreach authorization requires that version, the active unused link and the owning founder. A changed version hides stale authorization. A fresh launch invalidates the old unused token. The research draft only includes the link after authorization. Launch still exposes the interview link to its founder in Experiment Lab. Email is BLOCKED and nothing is sent.
5. **Interview.** Reload after one or two answers restores progress with a neutral continuation prompt. No saved answers are returned to the browser. Explicit refusal such as “not willing to pay” takes precedence over supporting phrases. A non-supporting completion permits a new founder-approved study link while retaining the old participant's withdrawal right. A valid supporting completion cannot be silently replaced.
6. **Judgment and Monitor.** Match the stored answer digest, session, evidence and criterion. Insufficient evidence blocks approval. A passing response still requires version-bound founder judgment. Withdrawal reopens the decision, moves the linked assumption to AT RISK and invokes existing dependency propagation. The worker tests also cover restart, account isolation, stale authorization, unrelated evidence, retry exhaustion and release of the idempotency key.

## Reproduce local checks

Use a disposable checkout with no live secrets, a local MongoDB listening only on 127.0.0.1 and a working Chromium installation. Leave PLAYWRIGHT_BASE_URL unset. Commands below use Bash. Omit the Chromium override if using Playwright's installed browser.

```bash
npm ci --no-audit
export FOUNDEROPS_LOCAL_TEST_MONGO_PORT=27091
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
npm run lint
node --import tsx --test src/backend/__tests__/research.test.ts
npm test
node --test scripts/check-release.test.mjs scripts/combined-diagnostics.test.mjs
node --import tsx scripts/verify-combined.mjs --local-two
npm run build
npm run test:e2e
node scripts/verify-judge-local.mjs
npm audit --json
```

| Executed check | Evidence |
|---|---|
| Install | Initial `npm ci --dry-run --ignore-scripts --no-audit` failed with 81 missing entries. Regenerated the lock in a clean copy using `npm install --package-lock-only --no-audit --ignore-scripts --prefer-offline`. Restored matching integrity metadata from prior lock entries and cached registry tarballs. Clean install succeeded. Final `npm ci --offline --no-audit` installed 223 packages, then type check and build passed. npm warned about package install scripts. |
| TypeScript, build and automated tests | PASS. 83/83 including 4 focused research cases. 3/3 separate release and diagnostic tests. Vite emitted a nonfatal React compiler directive warning. |
| Local MongoDB | PASS. Research test reconnect and expired lease recovery. Separate deterministic two-founder run passed majority reads, fresh process authentication, historical replay and owned test database cleanup. |
| Playwright | PASS 24/24 across desktop, mobile and reduced motion. Includes private signup, missing-key blocker, judge workspace, persisted public interview reload and withdrawal. This does not demonstrate live provider discovery. |
| Local production smoke | PASS. Production-mode API and built frontend on loopback. HTTP 200 with ready and storageReady true. Fresh private browser saw DEC-01 under ws-judge. POST research returned 403. Owned database removed. Generated invalid model key with zero AI budgets. No provider call. |
| Security | npm audit zero vulnerabilities. Semgrep 79 applicable rules on 10 changed TS/TSX files, 71 on 3 release scripts, zero findings or errors. Offline Trivy with development dependencies reported no vulnerability or secret matches. Zero supported configuration files detected. Scans have limited scope and database freshness. |

Scanner commands used local binaries equivalent to the following, with JSON captured outside the repository.

```bash
semgrep scan --config p/typescript --config p/react --config p/nodejs --config p/owasp-top-ten --metrics=off --json $(git diff --name-only aa708b5 HEAD | grep -E 'tsx?$')
semgrep scan --config p/nodejs --config p/owasp-top-ten --metrics=off --json scripts/{check-release,check-release.test,verify-judge-local}.mjs
trivy fs --scanners vuln,secret,misconfig --skip-db-update --skip-check-update --offline-scan --include-dev-deps --skip-dirs node_modules --skip-dirs dist --skip-dirs docs --skip-dirs public --format json .
```

## Production configuration and judge demo

Use the names in [.env.example](../.env.example) in a secret manager. Never commit credentials. Use a single instance with a persistent worker. The existing shared app_state document has a 15,500,000-byte safety limit. Monitor size, failed jobs and remaining quota. Do not infer free API access from a student subscription.

- Build with `npm ci` and `npm run build` before setting production-only runtime variables. Use Node 24 and npm 11 for the tested setup.
- Set NODE_ENV=production, PORT=3000, APP_URL to the real HTTPS origin without a path, and MONGODB_URI to an Atlas SRV URI with an explicit database in the URI or MONGODB_DB_NAME. Limit Atlas network access and database privileges. Production disables JSON fallback.
- Use fresh, distinct SESSION_SECRET, FOUNDEROPS_ADMIN_PASSCODE and FOUNDEROPS_JUDGE_PASSCODE. Generate high-entropy values. The judge passcode must be 12–128 characters. Only provide the judge passcode privately. Configure GEMINI_API_KEY and optionally TAVILY_API_KEY only after confirming free-tier access. Set positive FOUNDEROPS_AI_PER_DAY and FOUNDEROPS_AI_GLOBAL_PER_DAY within verified account limits. Keep FOUNDEROPS_TRUST_PROXY disabled except behind a trusted sanitizing proxy.
- Run `npm run release:check` from the project root. Exit 2 indicates missing or unsafe configuration. This static check cannot validate provider credentials. The current environment correctly returned BLOCKED. The runtime command is `npm start` only in an authorized environment. Verify /api/ready for production mode, ready and readiness.storageReady. Model configuration presence is not a model call.

**Reproducible fixture demo.** Run the loopback smoke command above for the automated fresh-browser check. For an interactive review on an authorized instance, use a private window at /?signin, log in as judge@founderops.invalid with the separate judge secret, and confirm Judge sandbox. Open DEC-01, inspect evidence and thresholds, inspect the linked experiment, then use Monitor to compare snapshots. The judge workspace contains shared fixtures. Do not enter real customer details. Do not present fixture results as live research. External research requires a separate private founder.

**Remaining owner verification.** Rotate exposed credentials and confirm free-tier billing and quota. Use a separate terminal with only test-scoped credentials for the following command. Grant create/drop permission only for the disposable database. Do not reuse the temporary database settings in the production shell.

```powershell
$env:MONGODB_DB_NAME = 'fo_e2e_' + [guid]::NewGuid().ToString('N').Substring(0,24)
$env:FOUNDEROPS_ALLOW_TEMP_DROP = 'yes'
node --import tsx scripts/verify-combined.mjs --research
```

This uses real search, model and Atlas services when available, with scripted consenting test answers. Confirm real returned source relevance separately using a private test founder. Verify production readiness and judge access on an authorized target before submission. No public deployment or email transmission is part of this release.

### Live research diagnostic run

Owner diagnostics established normal Gemini generation, standalone Tavily search and Atlas connectivity. Google grounding returned HTTP 429. The historical generic provider 503 cannot be attributed retrospectively. The shared error originated from either Gemini generateContent or Tavily search. Individual website retrieval failures followed a different path. This flow uses generateContent candidate text, not the Interactions output field.

With Node 24 and dependencies installed, run from the project root on a test-authorized Atlas account with free-tier capacity:

```powershell
node --import tsx scripts/verify-combined.mjs --research --tavily-first --isolated-drop
```

The research parent reads allowlisted .env keys, with exported values taking precedence. The flags bypass Google grounding and select a fresh temporary database, overriding any deployed database name. Cleanup requires the matching ownership marker. No email is sent. The interview uses scripted participant answers. The search and model calls require actual providers. No live pass was established in the cloud checkout.

Set FOUNDEROPS_SEARCH_MODE=tavily-first for the application to use this routing. The default google-first can fall back to Tavily. Gemini still performs planning, analysis, experiment design and signal checking. Transient research requests have at most three attempts per job attempt, with one- and two-second waits. Each consumes a quota reservation. The verifier follows at most two durable job attempts. Authentication, invalid requests and exhausted quota are not retried against the same provider. Public completion evaluation retains its separate single reservation. Trace messages identify the provider, stage, HTTP status and JSON validation result. SOURCE lines show verified public names and citations with query parameters removed. Source matching checks text provenance, not commercial intent.

### Owner trace at 594cad8 and follow-up

The owner-run Tavily-first verification failed. Gemini planning validated, three Tavily searches returned HTTP 200, and retrieval yielded 4 + 4 + 2 pages before cross-query deduplication. Gemini analysis returned HTTP 503 on transient attempts, then validated both JSON results. Verification retained 2/8 candidates and then 0/12. The worker discarded the first set on expansion. The trace did not identify individual rejection reasons or establish an independent buyer and competitor pair. Temporary database removal passed.

The follow-up keeps the first verified findings in the checkpoint and merges deduplicated additions. Gemini selects page-bound passage IDs. The server resolves verbatim text from the retrieved page and checks the existing evidence and qualification rules. Traces include rejection counts and separate competitor and qualified buyer totals. Four offline contract tests, TypeScript and build passed. Manual reads of two unrelated public pages verified extraction and retention only. The new live research run is still required.
