# FounderOps — Final MongoDB Atlas Verification

> Historical run. See [the current release audit](FINAL_PROJECT_AUDIT.md) for the latest verdict.

## Priority 1 Release Verification Follow-up

- **Isolated Atlas Persistence, Restart Recovery, Snapshot Integrity & Background Jobs (`PASS` — externally executed)**: Account-owner run of `scripts/verify-atlas.ts` against live MongoDB Atlas passed: `PASS: stale approval, restart recovery, unique snapshots & background jobs verified`. Existing `founderops` records were preserved untouched.
- **Fixes Applied to `scripts/verify-atlas.ts`**:
  - Truncated the isolated database UUID suffix to 20 characters (`founderops_check_<20-hex>`, 37 chars) to respect Atlas's 38-byte database name limit.
  - Caught `isolated.dropDatabase()` cleanup permission failures as a non-fatal warning (`Cleanup pending: could not drop temporary database ...`) so test results are never masked.
- **Temporary Database Cleanup (`PENDING`)**: Manual cleanup of the temporary `founderops_check_*` database in MongoDB Atlas is marked **PENDING** where the runtime user lacks `dropDatabase` privileges.
- **App Runtime Readiness & Live Gemini API (`PASS`)**: Local app runtime `http://127.0.0.1:3000/api/ready` (`200`) returns `ready: true`, `readyForProduction: true`, `mongoConnected: true`, `mongoDbName: "founderops"`, `mongoIndexesVerified: true`, `geminiConfigured: true` (`gemini-3.5-flash-lite`), `authRequired: true`. Live Gemini hybrid classifier verified (`source: "gemini-hybrid"`, `aiCalls: 1`, `latencyMs: 2052`, `tokens: 258`).
- **Deployment Scope**: Public `NODE_ENV=production` deployment, judge access, and full 20-step deployed E2E are deferred to **Phase 13** per user request.
- **Verdict**: **`CONDITIONAL GO`** (Ready for Phase 13 deployment; pending temporary `founderops_check_*` DB cleanup and Phase 13 public deployment verification). See [`docs/PRIORITY_1_RELEASE_VERIFICATION.md`](./PRIORITY_1_RELEASE_VERIFICATION.md).

## Follow-up after 8533213

**Live Atlas verification BLOCKED.** SRV lookup failed and all three member hosts refused connections before authentication. No customer data was written. The earlier 7/7 result below applies only to the historical run.

Conflicting approvals and experiment launches now return HTTP 409. Snapshot revisions survive compaction and legacy duplicate labels can be selected by unique key. Local lint, build, 69/69 automated tests and 15/15 Chromium tests passed.

With MONGODB_URI set securely, run `node --import tsx scripts/verify-atlas.ts` to check stale approval rejection and snapshot revision uniqueness on Atlas. This requires permission to create and drop a disposable database with a random name.

## Historical report

**Historical verdict: GO for Hackathon Submission & Production Atlas Demo** *(with documented deployment/multi-customer boundaries below)*

- **Baseline Commit**: `debb6b6967552f1468b4cb22bb33eef2d546d9c7` ([Phase 12.1 Recovery](./PHASE_12_1_RECOVERY.md) & [Codex Verification](./CODEX_FINAL_VERIFICATION.md))
- **Verification Window (UTC)**: `2026-12-17T02:40:09.331Z` → `2026-12-17T02:41:00.051Z`
- **Target Cluster**: Live MongoDB Atlas (`8.0.40-patch-1d3ae863dea`, 3-node SRV replica set over TLS 1.3, port `27017`)
- **Isolated Verification Database**: `founderops_atlas_verify_20261217` (verified via `resolveMongoDbName()` before any write; pre-existing databases `founderops` and `Leads` verified untouched before and after with `zeroCustomerRecordsModified: true`)
- **Verification Mode**: Native `NODE_ENV=production` (`node server.ts` serving compiled `dist/` assets) + `FOUNDEROPS_DISABLE_JSON_FALLBACK=1` + independent `MongoClient` reads (`readConcern: { level: "majority" }`) + headless Chromium (`160.0.8195.19`)

---

## Executive Summary Table (7/7 Live Atlas Checks)

| # | Verification Requirement | Result | Independent Atlas & Runtime Proof |
|---|---|---|---|
| 1 | Live Atlas connection, authentication & production readiness | **PASS** | TLS 1.3 + SCRAM auth succeeded (`pingOk: 1`); production boot in `2,474 ms`; `GET /api/health` (`200`) & `GET /api/ready` (`200`, `ready: true`, `mode: "production"`, `storageEngine: "mongodb"`, `mongoDbName: "founderops_atlas_verify_20261217"`); independent `listCollections` verified `app_state`, `audit_events`, `graph_snapshots` and all 7 indexes (`revision: 1`). |
| 2 | Persist decisions, evidence, approvals, experiments & interview responses | **PASS** | Created `ATLAS-DEC-01`..`03`, verbatim provenance evidence `EV-ATL-01` (`startOffset: 17`) & `EV-ATL-03`, experiment `EXP-11`, launch approval + founder decision approvals (`3` `approvalSnapshots`), and `2` consented public interview responses (`COMPLETED` → `EV-7DB0`). Independent majority-read `MongoClient` verified all records in `app_state` (`revision: 14`), `13` documents in `audit_events`, and `10` documents in `graph_snapshots`. |
| 3 | Restart server & confirm all records reload from Atlas without JSON fallback | **PASS** | Terminated Server #1 (`storePath1Exists: false`), started Server #2 on a new non-existent store path (`storePath2Exists: false`, `jsonFallbackDisabled: true`). `GET /api/health` reported `mongoLoadedFromAtlas: true`; pre-restart HMAC-SHA256 Bearer session remained valid via `SESSION_SECRET`; all `6` workspace decisions, `7` experiments, `13` audit events, and `2` completed interview responses reloaded directly from Atlas. |
| 4 | Explicit founder approval, stale approval rejection & automatic decision regression | **PASS** | Satisfying `2/2 PASS` criteria left `ATLAS-DEC-01` and `ATLAS-DEC-02` in `NEEDS REVIEW` (never auto-approved). Unearned approval returned `409`, missing hash returned `400`, stale `expectedVersionHash` returned `409 STALE_VERSION_PRECONDITION`. Participant withdrawal on `EXP-11` cascaded `ATLAS-DEC-01` (`APPROVED` → `REVALIDATION`), paused dependent `ATLAS-DEC-02` (`APPROVED` → `PAUSED`), and preserved independent `ATLAS-DEC-03` (`APPROVED`), confirmed via independent Atlas read. |
| 5 | Immutable historical snapshots, autonomous expiry & durable job recovery | **PASS** | All `13` persisted `graph_snapshots` in Atlas passed canonical SHA-256 `verifySnapshot()` and rejected tampered payloads; historical `GET /api/v1/monitor/graph?version=rev-11` replayed `APPROVED` states (`ca8d0336...658`) while current `v1.3` showed regressed states; `/api/v1/workspace/reset` denied (`403`). Simulated worker crash left `JOB-1797475227770-0c7d28` stuck in `RUNNING` (`attempts: 1`, 50 ms lease) in Atlas; Server #3 startup recovered the expired lease (`attempts: 2` → `COMPLETED`), expired `EV-EXP-01`, and reopened `ATLAS-EXPIRY-01` (`REVALIDATION`). |
| 6 | Audit integrity, tenant isolation, concurrent writes & database failure recovery | **PASS** | Independent read of Atlas `audit_events` verified per-workspace SHA-256 hash chains (`30/30` events in `ws-dental-demo-01`, `1/1` in `ws-medtech-isolated-02`, tamper detection `true`). Anonymous read returned `401`, cross-tenant falsify `404`, spoofed `X-Workspace-ID` `403`. `8` concurrent HTTP evidence writes all returned `201` (`8/8` persisted); `2` independent `PersistentDatabase` instances writing concurrently resolved via optimistic `revision` CAS (`35` → `37`) persisting both `CAS-WRITER-A` and `CAS-WRITER-B`. Forced `MongoClient` outage flipped `/api/ready` to `503` and rejected `OUTAGE-GHOST-DEC` with `503` + atomic in-memory rollback, then recovered automatically to `200`/`201` (`RECOVERED-ATLAS-DEC`). |
| 7 | Acknowledged write durability, document size limits & judge access | **PASS** | Immediate `t+0ms` independent `readConcern: "majority"` reads after HTTP `201`/`200` confirmed `w: "majority"` durability prior to HTTP acknowledgement. `>64 KB` HTTP JSON returned `413`; `>16 MB` (`33,647,218` bytes) BSON mutation threw `DocumentSizeLimitError` (`413`) with atomic rollback; adaptive compaction kept `app_state` at `113,685` bytes (`<= 196,608` test cap, `3` inline snapshots) while archiving `41` immutable snapshots in `graph_snapshots`. Headless Chromium verified anonymous public `/i/:token` submission persisted to Atlas with zero internal leakage, demo-session blocked (`403`), and passcode sign-in rendered Workspace & Monitor DAG with `0` browser errors. |

---

## Confirmed Defects Fixed During Atlas Verification

Only confirmed defects uncovered during code inspection and live MongoDB Atlas 8.0.40 testing were patched:

1. **Hardcoded `'founderops'` Database Selection & Error Redaction (`src/backend/persistence.ts`)**
   - *Defect*: `client.db('founderops')` was hardcoded in four call sites, ignoring `MONGODB_DB_NAME` and the `MONGODB_URI` path segment and preventing isolated database targeting.
   - *Fix*: Added `resolveMongoDbName()` (`MONGODB_DB_NAME` override → `MONGODB_URI` path → `'founderops'`, validated against illegal MongoDB characters and 63-byte cap) plus `redactMongoSecrets()` so `mongoError` in `/api/health` and `/api/ready` never leaks credentials.

2. **Local JSON Fallback Active in `NODE_ENV=production` (`src/backend/persistence.ts`)**
   - *Defect*: `PersistentDatabase.load()` read and wrote `.founderops_store.json` unconditionally at startup even when `NODE_ENV=production`.
   - *Fix*: Added `isJsonFallbackDisabled()` (`NODE_ENV === 'production'` or `FOUNDEROPS_DISABLE_JSON_FALLBACK=1`) suppressing all `.founderops_store.json` reads and writes across `load()`, `initMongoStorage()`, `commit()`, and `save()`.

3. **Unacknowledged Fire-and-Forget Writes, Swallowed Failures, Disconnect Latch & Multi-Writer Overwrites (`src/backend/persistence.ts`, `src/backend/app.ts`, `src/backend/regression.ts`, `src/backend/worker.ts`)**
   - *Defect*: HTTP routes acknowledged `200`/`201` before `mongoWriteQueue` finished; write errors were swallowed while leaving in-memory state diverged from Atlas; `pingMongo()` setting `mongoConnected = false` permanently disabled subsequent MongoDB writes (`if (this.mongoConnected && this.mongoClient)`); and `replaceOne({ _id: 'primary' })` lacked optimistic concurrency control.
   - *Fix*: Added per-instance HTTP write serialization and a response durability barrier (`await dbInstance.awaitDurableCommit()`) enforcing `{ writeConcern: { w: 'majority' } }` before HTTP `2xx` responses (and before SSE emission), atomic rollback to `lastDurableSnapshot` + HTTP `503` on write failure, automatic reconnect recovery via `this.mongoClient`, and optimistic `revision` compare-and-swap (`replaceOne` matching `revision` with reload-and-replay across concurrent writers).

4. **MongoDB 8.0 `$setOnInsert` Key-Order Mismatch in `verifySnapshot` (`src/backend/persistence.ts`)**
   - *Defect* *(caught live on Atlas)*: MongoDB 8.0 sorts top-level `$setOnInsert` document keys lexicographically (`affectedDecisions`, `decisionVersions`, ...) when upserting into `graph_snapshots`, causing `JSON.stringify(payload)` key-order mismatches in `verifySnapshot()`.
   - *Fix*: Canonicalized top-level snapshot payload field ordering in `verifySnapshot()` while rejecting unexpected extra fields and preserving `stateHash === digest(snapshot.decisions)`.

5. **Unpopulated `audit_events` Collection, Sub-Millisecond ID Collisions & CAS Ordering (`src/backend/persistence.ts`, `src/backend/app.ts`, `src/backend/experiments.ts`)**
   - *Defect*: `audit_events` was indexed at startup but never written to; `SNAP-${Date.now()}` and `Math.floor(Math.random() * 1000)` could collide under concurrent writes; and speculative CAS attempts could write out-of-order `seq` numbers if executed prior to winning the `app_state` CAS.
   - *Fix*: Added CSPRNG ID suffixes, per-workspace SHA-256 audit hash chaining (`seq`, `prevHash`, `entryHash`) verified by `verifyAuditChain()` and `GET /api/v1/audit/verify`, and `$setOnInsert` persistence to `audit_events` and `graph_snapshots` strictly after winning the `app_state` `revision` CAS.

6. **Unhandled 16 MB BSON Document Size Limit & Static `SESSION_SECRET` Capture (`src/backend/persistence.ts`, `src/backend/app.ts`, `src/backend/auth.ts`)**
   - *Defect*: Unbounded inline `graphSnapshots` and `auditEvents` had no BSON byte measurement, compaction, or `413` rollback boundary, and `auth.ts` read `SESSION_SECRET` only once at module import time.
   - *Fix*: Added exact `BSON.calculateObjectSize` measurement, adaptive inline compaction archiving older snapshots/audits to `graph_snapshots` and `audit_events` (preserving `auditChainAnchors`), `DocumentSizeLimitError` (`HTTP 413`) with atomic rollback above `15.5 MB` / `16 MB`, JSON `413` handling for `>64 KB` HTTP requests, and dynamic `getSigningSecret()` lookup.

---

## Customer & Existing Database Non-Modification Proof

Pre-existing cluster databases were fingerprinted read-only before and after the entire verification suite:

- **`founderops`**: Retained exact decision set `["DEC-01", "DEC-02", "DEC-03", "DEC-MT-01"]`, `leakedTestRecordsInFounderops: []`, `founderopsHasVerificationRevisionField: false`, collections `["app_state", "audit_events"]` unchanged.
- **`Leads`**: Retained exact document counts `{ "missions": 6, "Leads": 0 }` unchanged.
- **Credential Hygiene**: Zero connection URIs, usernames, passwords, passcodes, API keys, or session secrets logged or committed.

---

## Regression & Build Suite Results

- `npm run lint` (`tsc --noEmit`): **PASS** (`0` errors)
- `npm test`: **66/66 PASS** (`0` failed, `0` skipped — original `59/59` suite plus `7` new deterministic Atlas isolation, credential redaction, no-JSON-fallback, audit hash chain, BSON limit/compaction, dynamic `SESSION_SECRET`, and `$setOnInsert` canonical snapshot tests in `src/backend/__tests__/atlas_persistence_guards.test.ts`)
- `npm run build` (`vite build`): **PASS** (`dist/` production bundle built cleanly)
- `npm run test:e2e` (Playwright Chromium across desktop `1440×900`, mobile `390×844`, and `reduced-motion` on isolated local storage): **15/15 PASS**

---

## Remaining Operational Boundaries

1. **External Cloud Hosting URL (`APP_URL`)**: Local `.env` does not set a public `APP_URL`. Production-mode static + API serving, passcode authentication, and anonymous public `/i/:token` judge interviews passed locally against live MongoDB Atlas; set `APP_URL` to the public HTTPS origin and share the judge passcode (or a launched `/i/:token` link) when hosting externally.
2. **Account Directory & Quotas**: Built-in founder principals (`aarav@dentalops.in`, `priya@medtech.in`) authenticate against `FOUNDEROPS_ADMIN_PASSCODE`. Provision per-user credentials and monitor Gemini `gemini-3.5-flash-lite` and Atlas M0 free-tier quotas before multi-customer production onboarding.
