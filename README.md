# FounderOps — Autonomous Business Decision Regression Engine

FounderOps is a full-stack decision intelligence platform that continuously validates business decisions against living customer evidence, automatically propagates evidence withdrawals/expiries/contradictions through a typed directed acyclic dependency graph (DAG), preserves unaffected decision branches, and requires version-bound human founder approval before launching targeted revalidation experiments.

## Verification status

**Current Priority 1 release verdict: `CONDITIONAL GO` (Ready for Phase 13 deployment).** Local regression (`npm ci`, `npm run lint`, `npm test` **69/69 PASS**, `npm run build`, `npm run test:e2e` **15/15 PASS** on isolated local store, `npm audit` **0 vulnerabilities**, secret scan clean), live Gemini `gemini-3.5-flash-lite` hybrid classification, and externally executed live Atlas verification (`scripts/verify-atlas.ts`: stale approval `409`, restart recovery, unique compacted snapshots & durable background jobs) passed. Temporary `founderops_check_*` database cleanup is **PENDING**, and public `NODE_ENV=production` deployment + judge access are deferred to **Phase 13** — see [`docs/PRIORITY_1_RELEASE_VERIFICATION.md`](./docs/PRIORITY_1_RELEASE_VERIFICATION.md).

Historical reference: At baseline commit `debb6b6` ([`docs/ATLAS_FINAL_VERIFICATION.md`](./docs/ATLAS_FINAL_VERIFICATION.md)), a prior live MongoDB Atlas `8.0.40` run (`7/7 PASS`, **66/66** tests at that time) and [Phase 12.1 recovery](./docs/PHASE_12_1_RECOVERY.md) were recorded and remain preserved for traceability.

- Evidence PASS makes a decision eligible for review. Only **Approve decision** by an authenticated founder with the current version can set APPROVED. Override is a separate, reasoned judgment. Launching an interview requires its own approval.
- Monitor shows current data and recorded workspace revisions. Legacy summaries lack replayable state. SHA-256 detects changes against the recorded digest. It cannot prevent a database administrator from rewriting the store.
- One in-process worker checks for due expiry work at startup and every minute using the persisted queue with bounded attempts and expired-lease recovery. Multi-writer state updates use optimistic `revision` compare-and-swap against Atlas `app_state`, with append-only `audit_events` and `graph_snapshots` collections and adaptive BSON compaction.
- Exact excerpt verification checks supplied text. It cannot prove that a source is genuine. Participant withdrawal removes support from current criteria while retaining audit history.

## Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, React Router, `@xyflow/react` + `@dagrejs/dagre` (dependency graph), `motion`.
- **Backend**: Node.js 22+, Express 4, Zod 4 validation, HMAC-SHA256 Bearer sessions + `scrypt` passcode verification, SSE real-time updates, durable retry/lease job runner.
- **AI Model**: Google Gemini API (`@google/genai` Interactions API) running **`gemini-3.5-flash-lite`** with `store: false` when configured.
- **Database**: MongoDB Atlas (`mongodb` official driver) in production; fail-closed startup in `NODE_ENV=production` refuses to silently fall back to local storage.

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for the complete system diagram and data flow.

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js** `>= 22.18.0`
- **npm** `>= 10.0.0`
- A Gemini key for live model features. Check quota and billing first.
- A **MongoDB Atlas** free M0 cluster connection string (required for production; local development falls back to `.founderops_store.json` only when `NODE_ENV !== 'production'`)

### 1. Install Dependencies
```bash
npm ci
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and populate all four required secrets:

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="your-gemini-api-key"
MONGODB_URI="mongodb+srv://<username>:<url-encoded-password>@<cluster>.mongodb.net/founderops?retryWrites=true&w=majority"
FOUNDEROPS_ADMIN_PASSCODE="your-strong-founder-passcode"
SESSION_SECRET="your-random-32-plus-character-signing-secret"
APP_URL="http://localhost:3000"
NODE_ENV="development"
PORT="3000"
```

> **MongoDB Atlas tip**: If your database password contains special characters (`@`, `#`, `:`, `/`, `%`, `?`), URL-encode them in `MONGODB_URI`, and verify your Atlas Network Access IP allowlist and Database Access `readWrite` permissions.

### 3. Run Development Server
```bash
npm run dev
```
The full-stack app (Express API + Vite frontend) runs at `http://localhost:3000`.

- Health endpoint: `GET /api/health`
- Production readiness probe (fails closed with HTTP `503` in production if any secret or MongoDB Atlas is unavailable): `GET /api/ready`

---

## Verification, Benchmarks & Testing

### Unit, Contract, Security & Regression Tests
```bash
npm test
```

### Quantitative Benchmark Suite (Provenance, Classification, Regression DAG)
```bash
npm run benchmark
```

### Type Check & Production Build
```bash
npm run lint
npm run build
```

### Playwright End-to-End Browser Suite (Chromium-enabled environments)
```bash
npx playwright install chromium
npm run test:e2e
```
Use a disposable local store or isolated test deployment only. Browser tests launch interviews and request workspace reset.
```bash
PLAYWRIGHT_BASE_URL="https://your-isolated-test-url" \
FOUNDEROPS_ADMIN_PASSCODE="your-passcode" \
npm run test:e2e
```

---

## Production Deployment

1. Build the frontend bundle:
   ```bash
   npm run build
   ```
2. Set production environment variables (`NODE_ENV=production`, `MONGODB_URI`, `GEMINI_API_KEY`, `FOUNDEROPS_ADMIN_PASSCODE`, `SESSION_SECRET`, `APP_URL`, `PORT=3000`).
3. Start the production server:
   ```bash
   npm start
   ```
4. Verify `/api/ready` returns HTTP `200` with `"ready": true` and `"storageEngine": "mongodb"`. If any secret is missing or MongoDB Atlas is unreachable in `NODE_ENV=production`, startup deliberately fails closed (`PRODUCTION_FAIL_CLOSED`).

---

## Documentation & Hackathon Artifacts

- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — System architecture & Mermaid data-flow diagram
- [`docs/AI_DISCLOSURE.md`](./docs/AI_DISCLOSURE.md) — Transparent Gemini usage, deterministic boundaries and model limitations
- [`docs/TIME_SAVED_REPORT.md`](./docs/TIME_SAVED_REPORT.md) — Modeled steps and historical latency figures
- [`docs/HUMAN_JUDGMENT_REPORT.md`](./docs/HUMAN_JUDGMENT_REPORT.md) — Version-bound approvals, stale-state guards & human-in-the-loop auditability
- [`docs/RESPONSIBLE_AI_AND_PRIVACY.md`](./docs/RESPONSIBLE_AI_AND_PRIVACY.md) — Consent gates, zero internal leakage, withdrawal-to-regression loop & security hardening
- [`docs/HACKATHON_SUBMISSION.md`](./docs/HACKATHON_SUBMISSION.md) — Judging mechanisms, 3-minute demo script and Devpost submission copy
- [`docs/PRIORITY_1_RELEASE_VERIFICATION.md`](./docs/PRIORITY_1_RELEASE_VERIFICATION.md) — Current Priority 1 release readiness report (`NO-GO` / blockers & latest regression)
- [`docs/ATLAS_FINAL_VERIFICATION.md`](./docs/ATLAS_FINAL_VERIFICATION.md) — Live MongoDB Atlas verification log (latest follow-up + historical `debb6b6` `7/7 PASS`)
- [Phase 12.1 recovery and release limits](./docs/PHASE_12_1_RECOVERY.md)
- [Independent verification](./docs/CODEX_FINAL_VERIFICATION.md)
- [Product specification](./docs/PRODUCT_SPEC.md) · [System design](./docs/SYSTEM_DESIGN.md) · [Phases](./docs/PHASES.md)
- [Engineering rules](./docs/RULES.md) · [Skills](./docs/SKILLS.md) · [All documentation](./docs/)
