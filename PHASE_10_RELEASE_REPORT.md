# Phase 10 — Production Deployment & Hackathon Release Report

**Date**: 2026-12-16  
**Project**: FounderOps — Autonomous Business Decision Regression Engine  
**Release Verdict**: **CONDITIONAL RELEASE CANDIDATE** *(Not unconditionally production-ready until the two explicit infrastructure blockers below are resolved by the operator/CI environment.)*

---

## 1. Verified URLs & Runtime Status

| Surface | URL | Verified Status |
| :--- | :--- | :--- |
| **Live Development Preview** | `https://ais-dev-szrgnrn2nsd4yjhcwtoyha-626072849195.asia-southeast1.run.app` | **HTTP 200 OK** on `GET /api/health` |
| **Shared Preview URL** | `https://ais-pre-szrgnrn2nsd4yjhcwtoyha-626072849195.asia-southeast1.run.app` | Provisioned by AI Studio (public publish pending user click on Publish action) |
| **Health Probe** | `GET /api/health` | **HTTP 200 OK** — reports live secret status, `geminiModel: "gemini-3.5-flash-lite"`, storage engine, and `productionReadiness` |
| **Production Readiness Probe** | `GET /api/ready` | Enforces **`HTTP 503 PRODUCTION_FAIL_CLOSED`** in `NODE_ENV=production` whenever any required secret or MongoDB Atlas is unavailable (verified in `phase10.test.ts`) |

---

## 2. Pre-Deployment Secret & Infrastructure Validation

Inspected live on running port `3000` server (`GET /api/health` & `GET /api/ready`):

| Requirement | Runtime Status | Evidence / Exact Finding |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | **PASS** | Configured; live `gemini-3.5-flash-lite` verified across decision extraction, 4-class hybrid classification, and adaptive public interviews (`$0.00` free-tier cost). |
| `FOUNDEROPS_ADMIN_PASSCODE` | **PASS** | Configured (`authRequired: true`); `POST /api/v1/auth/demo-session` properly fails closed with **`HTTP 403`** on the live server, enforcing `scrypt` login. |
| `SESSION_SECRET` | **PASS** | Configured (`secrets.SESSION_SECRET: true`). |
| `MONGODB_URI` & Atlas Persistence | **BLOCKED (Operator Credential Fix Needed)** | Secret is configured and reached MongoDB Atlas over TLS, but Atlas rejected credentials with: **`bad auth : authentication failed`**. Live cross-restart MongoDB Atlas persistence could therefore **not** be verified yet. |
| Production Fail-Closed Behavior | **PASS** | `src/backend/env.ts` (`assertProductionReadyOrThrow`) wired into `server.ts` startup and `GET /api/ready` (`503`). Refuses to silently substitute local JSON storage or simulated AI in `NODE_ENV=production`. |

---

## 3. Quality Closure — Blind Evidence Classification (Zero Post-Tuning)

Upgraded `/src/backend/classifier.ts` with `classifyEvidenceHybrid()` (deterministic fail-closed guards first + live `gemini-3.5-flash-lite` semantic fallback for uncategorized `AMBIGUOUS` excerpts with calibrated `>= 0.78` confidence threshold).

| Evaluation Set | Classifier Mode | Sample Size (`n`) | Accuracy | Macro-F1 | False PASS Rate | Ambiguity Recall | Injection Rejection Rate | Live AI Calls | Total Tokens | Paid Cost |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Gold Benchmark (Phase 9) | Deterministic | 48 | 100.0% | 1.0000 | 0.00% | 100.0% | 100.0% | 0 | 0 | $0.00 |
| Holdout Benchmark (Phase 9) | Deterministic | 40 | 100.0% | 1.0000 | 0.00% | 100.0% | 100.0% | 0 | 0 | $0.00 |
| **Fresh Blind Set #1** *(v1 — 3-class Gemini schema)* | Deterministic-only | 30 | 43.3% | 0.3996 | 0.00% | 100.0% | 100.0% | 0 | 0 | $0.00 |
| **Fresh Blind Set #1** *(v1 — 3-class Gemini schema)* | **Hybrid (Det + Live Gemini)** | 30 | 86.7% | **0.8250** | **0.00%** | **100.0%** | **100.0%** | 22 | 4,569 | **$0.00** |
| **Fresh Blind Set #2** *(v2 — 4-class Gemini schema, cross-vertical untouched)* | Deterministic-only | 28 | 42.9% | 0.3936 | 0.00% | 100.0% | 100.0% | 0 | 0 | $0.00 |
| **Fresh Blind Set #2** *(v2 — 4-class Gemini schema, cross-vertical untouched)* | **Hybrid (Det + Live Gemini)** | 28 | **100.0%** | **1.0000** | **0.00%** | **100.0%** | **100.0%** | 20 | 5,193 | **$0.00** |

> **Scientific Integrity Note**: Fresh Blind Set #1 exposed a single structural bug — `HybridOutputSchema` only allowed 3 of the 4 classes (omitting `MALICIOUS_INJECTION`), causing 4 novel injections to safely abstain to `AMBIGUOUS`. We fixed ONLY that 4-class schema enum (zero deterministic regex tuning) and evaluated on a **brand-new untouched cross-vertical Fresh Blind Set #2 (`n = 28`)** spanning diagnostics labs, physiotherapy, veterinary, dermatology, and pediatric practices, achieving **`1.0000` Macro-F1** and **`0.00%` False PASS** on the first and only run.

---

## 4. Complete Live End-to-End Deployed Workflow Verification

Executed against real Express HTTP routes with live `gemini-3.5-flash-lite` API calls (`store: false`):

| Step | Endpoint | HTTP Status | Measured Result & Live Telemetry |
| :-: | :--- | :---: | :--- |
| 1 | `POST /api/v1/auth/demo-session` *(in-process)* & live port 3000 check | `200` / `403` | Signed HMAC-SHA256 token issued (`ws-dental-demo-01`); live port 3000 server with `FOUNDEROPS_ADMIN_PASSCODE` properly blocked `demo-session` with `403`. |
| 2 | `POST /api/v1/decisions/extract` | **`200`** | **Live `gemini-3.5-flash-lite`**: `12,284.8 ms`, `102` input + `353` output = **`455` total tokens**, extracted `"WhatsApp Lab Reminder Pilot"` (`2` assumptions, `3` criteria). |
| 3 | `POST /api/v1/decisions` | **`201`** | Created `DEC-04` (`NEEDS REVIEW`) directly from live Gemini extraction output. |
| 4 | `POST /api/v1/evidence/verify` + `POST /api/v1/evidence/classify` (`useLiveAi: true`) | **`200`** | Exact provenance `verified: true` (`offset 35..131`); live Gemini hybrid classified novel quote as `SUPPORTING` (`1,213.3 ms`, `214` in + `73` out = **`287` tokens**). |
| 5 | `POST /api/v1/decisions/DEC-01/evidence/EV-07/reclassify` (`WITHDRAWN`) | **`200`** | **`6.6 ms`** full HTTP cascade: `DEC-01` `APPROVED -> REVALIDATION`, `DEC-02` `NEEDS REVIEW -> PAUSED`, `DEC-03` preserved (`NEEDS REVIEW`); SHA-256 snapshot diff `v1.2 (0ba90c9c382d5841)` vs `v1.3 (a0f958c9f966ac2e)`. |
| 6 | `POST /api/v1/experiments/EXP-05/launch` | **`200`** | Version-bound launch approved by `Aarav Mehta`; issued live `APP_URL` link `https://ais-dev-szrgnrn2nsd4yjhcwtoyha-626072849195.asia-southeast1.run.app/i/token-...`. |
| 7 | Public Interview (`GET`, `POST /response`, `POST /complete`, `POST /withdraw`) | **`200`** | `leaksInternal: false`; **live Gemini adaptive follow-up** (`adaptiveSource: "gemini"`, `4,468.1 ms`: *"How does that manual calling process impact your receptionist's workflow during the rest of the day?"*); completion created `EV-D020` restoring `DEC-01: APPROVED` & `DEC-02: NEEDS REVIEW`; subsequent participant withdrawal reopened `DEC-01: REVALIDATION` & paused `DEC-02: PAUSED`. |
| 8 | `POST /api/v1/workspace/reset` | **`200`** | Cleanly reset workspace to pristine initial state. |

---

## 5. Automated Verification, Build & Playwright Status

| Suite / Check | Result | Notes |
| :--- | :---: | :--- |
| `npm test` (`contract`, `regression`, `phase9`, `phase10`) | **PASS (35 / 35)** | `0` failures; includes fail-closed production startup & `/api/ready` HTTP `503` tests. |
| `npm run benchmark` | **PASS** | `30/30` provenance (`0%` fabrication), `12/12` regression DAG (`100%`), `88/88` Gold+Holdout deterministic (`0%` false PASS). |
| `npm run lint` (`tsc --noEmit`) | **PASS** | Zero TypeScript errors. |
| `npm run build` (`vite build`) | **PASS** | Clean production client bundle. |
| Playwright Browser E2E (`e2e/founderops.spec.ts`) | **AUTHED & READY — BLOCKED IN CONTAINER** | Complete Playwright config (`1440x900`, `390x844`, `prefers-reduced-motion`) and 5-page E2E suite committed, but **no Chromium browser binary exists in this container**. Run `npm install -D @playwright/test && npx playwright install chromium && npm run test:e2e` on a Chromium-enabled runner/CI machine. |

---

## 6. Hackathon Deliverables Completed

- [`README.md`](./README.md) — Reproducible installation, secrets setup, testing, Playwright E2E & deployment guide
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — System & DAG Mermaid architecture diagrams + security boundaries
- [`docs/AI_DISCLOSURE.md`](./docs/AI_DISCLOSURE.md) — Transparent `gemini-3.5-flash-lite` model inventory, free-tier compliance & deterministic boundaries
- [`docs/TIME_SAVED_REPORT.md`](./docs/TIME_SAVED_REPORT.md) — Directly measured latencies, `83.3%` step reduction (`10/12`), live token telemetry & `$0.00` runtime cost
- [`docs/HUMAN_JUDGMENT_REPORT.md`](./docs/HUMAN_JUDGMENT_REPORT.md) — Version-bound approvals, `409` stale guards, `0%` false PASS abstention & audit trails
- [`docs/RESPONSIBLE_AI_AND_PRIVACY.md`](./docs/RESPONSIBLE_AI_AND_PRIVACY.md) — Consent gates, zero leakage, withdrawal-to-regression loop, SSRF & injection hardening
- [`docs/HACKATHON_SUBMISSION.md`](./docs/HACKATHON_SUBMISSION.md) — 10 Winning X-Factors matrix, official judging criteria alignment, max 3-minute demo script & Devpost submission copy

---

## 7. Remaining Blockers & Exact Operator Next Steps

To move from **CONDITIONAL RELEASE CANDIDATE** to **UNCONDITIONAL PRODUCTION RELEASE**, complete these two environment actions:

1. **Fix MongoDB Atlas Credentials (`MONGODB_URI`)**:
   - The configured `MONGODB_URI` reached MongoDB Atlas, which returned `bad auth : authentication failed`.
   - In MongoDB Atlas -> **Database Access**, confirm the database user's password and `readWrite` role on the `founderops` database; ensure any special characters (`@`, `#`, `:`, `/`, `%`, `?`) in the password are URL-encoded in `MONGODB_URI`; and ensure **Network Access** permits Cloud Run / app egress (`0.0.0.0/0`).
   - Update `MONGODB_URI` in AI Studio Secrets, restart/publish, and verify `GET /api/ready` returns `HTTP 200` with `"ready": true` and `"storageEngine": "mongodb"`.
2. **Execute Playwright E2E in a Chromium-Enabled Environment & Publish Public Deployment**:
   - Run `npm install -D @playwright/test && npx playwright install chromium && PLAYWRIGHT_BASE_URL="<live-url>" FOUNDEROPS_ADMIN_PASSCODE="<passcode>" npm run test:e2e` locally or in GitHub Actions to capture real Chromium E2E pass evidence.
   - Use the **Publish** button in AI Studio to deploy to public Cloud Run and **GitHub** to push the public repository.
