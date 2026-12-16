# FounderOps — Autonomous Business Decision Regression Engine

FounderOps is a full-stack decision intelligence platform that continuously validates business decisions against living customer evidence, automatically propagates evidence withdrawals/expiries/contradictions through a typed directed acyclic dependency graph (DAG), preserves unaffected decision branches, and requires version-bound human founder approval before launching targeted revalidation experiments.

## Core Capabilities

- **Autonomous Decision Regression Engine**: Deterministic topological evaluation (`PASS`, `FAIL`, `UNKNOWN`, `NEEDS_REVIEW`) across typed `Evidence -> Acceptance Criterion -> Assumption -> Decision` graphs with cycle detection, reverse dependency traversal, immutable SHA-256 before/after snapshots, and stale-approval invalidation.
- **Zero-Fabrication Exact Provenance**: Character-offset exact substring verification against raw transcripts and SSRF-hardened bounded HTTP sources (`0%` fabricated quote acceptance).
- **Hybrid 4-Class Evidence Classification**: Deterministic fail-closed security & negation guards (`MALICIOUS_INJECTION`, `CONTRADICTORY`, `AMBIGUOUS`, `SUPPORTING`) paired with live `gemini-3.5-flash-lite` semantic fallback (`store: false`, calibrated `>= 0.78` abstention gate, `$0.00` free-tier runtime cost).
- **Version-Bound Founder Judgment**: Optimistic concurrency (`expectedVersionHash` -> `409 Conflict` on stale state), mandatory override rationale, immutable approval snapshots, and hard founder approval gates before any external experiment launches.
- **Consent-Gated Public Participant Interviews**: Zero internal metadata leakage on `/i/:token`, live Gemini non-leading adaptive follow-ups, exit-early non-counting (`ABANDONED`), and closed-loop participant withdrawal that immediately reopens affected founder decisions.

---

## Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, React Router, `@xyflow/react` + `@dagrejs/dagre` (live DAG & snapshot diff), Three.js (3D Spatial Decision Gyroscope), `motion`.
- **Backend**: Node.js 22+, Express 4, Zod 4 validation, HMAC-SHA256 Bearer sessions + `scrypt` passcode verification, SSE real-time updates, durable retry/lease job runner.
- **AI Model**: Google Gemini API (`@google/genai` Interactions API) running **`gemini-3.5-flash-lite`** (officially free-tier eligible, `store: false`).
- **Database**: MongoDB Atlas (`mongodb` official driver) in production; fail-closed startup in `NODE_ENV=production` refuses to silently fall back to local storage.

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for the complete system diagram and data flow.

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js** `>= 22.0.0`
- **npm** `>= 10.0.0`
- A free-tier **Google Gemini API key** from Google AI Studio
- A **MongoDB Atlas** free M0 cluster connection string (required for production; local development falls back to `.founderops_store.json` only when `NODE_ENV !== 'production'`)

### 1. Install Dependencies
```bash
npm install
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

### Unit, Contract, Security & Regression Tests (35 automated tests)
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
npm install -D @playwright/test
npx playwright install chromium
npm run test:e2e
```
To target a live deployed URL instead of a local server:
```bash
PLAYWRIGHT_BASE_URL="https://your-deployed-url" \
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
- [`docs/AI_DISCLOSURE.md`](./docs/AI_DISCLOSURE.md) — Transparent Gemini usage, deterministic boundaries & free-tier compliance
- [`docs/TIME_SAVED_REPORT.md`](./docs/TIME_SAVED_REPORT.md) — Measured latencies, step reduction, live token counts & `$0.00` runtime cost
- [`docs/HUMAN_JUDGMENT_REPORT.md`](./docs/HUMAN_JUDGMENT_REPORT.md) — Version-bound approvals, stale-state guards & human-in-the-loop auditability
- [`docs/RESPONSIBLE_AI_AND_PRIVACY.md`](./docs/RESPONSIBLE_AI_AND_PRIVACY.md) — Consent gates, zero internal leakage, withdrawal-to-regression loop & security hardening
- [`docs/HACKATHON_SUBMISSION.md`](./docs/HACKATHON_SUBMISSION.md) — 10 Winning X-Factors, judging criteria alignment, 3-minute demo script & Devpost submission copy
- [`PHASE_10_RELEASE_REPORT.md`](./PHASE_10_RELEASE_REPORT.md) — Final release verification evidence, blind evaluation metrics & remaining blockers
