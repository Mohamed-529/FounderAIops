# FounderOps System Architecture

## Architectural Philosophy

FounderOps enforces a strict separation between **deterministic governance** and **bounded AI assistance**:

1. **Deterministic Core (Authoritative)**: Dependency graph evaluation, topological ordering, cycle detection, acceptance criteria counting, stale-approval invalidation, SHA-256 snapshot hashing, exact substring provenance, SSRF blocking, authentication, optimistic concurrency (`409 Conflict`), and rate limiting are 100% deterministic TypeScript services.
2. **Bounded AI Layer (`gemini-3.5-flash-lite`)**: Invoked strictly server-side via `@google/genai` (`ai.interactions.create`, `store: false`), validated against strict Zod schemas, gated by calibrated confidence thresholds (`>= 0.78`), and prohibited from overriding deterministic security guards or mutating approvals.

---

## System Diagram

```mermaid
flowchart TB
  subgraph Client["React 19 + Vite Frontend (5 Views)"]
    OV["Overview\nCommand Center + 3D Gyroscope"]
    DEC["Decisions\nExact Source Highlighting & Judgment"]
    EXP["Experiments\nApproval Gate & Share Links"]
    MON["Monitor\nLive React Flow DAG & Snapshot Diff"]
    PUB["Public Interview (/i/:token)\nConsent-Gated, Zero Internal Leakage"]
  end

  subgraph Edge["Express 4 API Layer (server.ts / src/backend/app.ts)"]
    AUTH["Auth & Tenant Isolation\nHMAC-SHA256 Bearer + scrypt Passcode\nNoSQL Prototype Guard + Rate Limiter"]
    PROV["Exact Provenance Engine\nCharacter Offsets + SSRF Guard (<=256KB)"]
    HYB["Hybrid 4-Class Evidence Classifier\nDeterministic Fail-Closed Guards -> Gemini Fallback"]
    REG["Autonomous Decision Regression Engine\nTyped DAG + Cycle Check + Topological Cascade\nRecorded workspace revisions + SHA-256"]
    INT["Public Interview Service\nApproval Gate + Consent + Withdrawal Loop"]
    JOBS["Durable Job Runner\nLeases + Crash Recovery + Idempotency"]
    SSE["Server-Sent Events (/api/v1/events)\nWorkspace-Scoped Live Updates"]
  end

  subgraph External["External & Persistence Layer"]
    GEM["Google Gemini API\ngemini-3.5-flash-lite (Free Tier)\nstore: false + Zod Schema Validation"]
    MONGO["MongoDB Atlas (Production)\nFail-Closed Startup Guard (env.ts)"]
    LOCAL["Local JSON Store (Dev Only)\n.founderops_store.json"]
  end

  OV & DEC & EXP & MON -->|Bearer Token + Idempotency-Key| AUTH
  PUB -->|Approval-Gated Token Only| INT

  AUTH --> PROV & HYB & REG & JOBS & SSE
  PROV --> REG
  HYB -->|Uncategorized Ambiguous Only| GEM
  AUTH -->|Decision Extraction| GEM
  INT -->|Non-Leading Adaptive Follow-Up| GEM
  INT -->|Completed / Withdrawn Evidence| REG

  REG --> MONGO
  REG -.->|NODE_ENV !== production only| LOCAL
  REG --> SSE
```

---

## Typed Dependency Graph Data Flow

```mermaid
flowchart LR
  EV["Evidence Nodes\n(EV-05, EV-06, EV-07)\nSHA-256 Verified Quote"] --> AC["Acceptance Criteria\n(AC-04: 2/3 -> FAIL)"]
  AC --> ASM["Assumptions\n(ASM-04: AT RISK)"]
  ASM --> D1["Decision DEC-01\n(APPROVED -> REVALIDATION)"]
  D1 --> D2["Dependent Decision DEC-02\n(NEEDS REVIEW -> PAUSED)"]
  D3["Independent Branch DEC-03\n(NEEDS REVIEW — PRESERVED)"]
  AC -.->|Generates Draft Only| EXP["Targeted Revalidation\nExperiment (EXP-05)"]
  EXP -.->|Requires Founder Signature| PUB["Public Interview (/i/:token)"]
  PUB -.->|Verified Response or Withdrawal| EV
```

---

## Security & Reliability Boundaries

- **Fail-Closed Production Startup (`src/backend/env.ts`)**: When `NODE_ENV=production`, `server.ts` invokes `assertProductionReadyOrThrow(storageStatus)` after MongoDB initialization. Missing any of `GEMINI_API_KEY`, `MONGODB_URI`, `FOUNDEROPS_ADMIN_PASSCODE`, or `SESSION_SECRET`, or an unreachable MongoDB Atlas cluster, aborts startup and forces `GET /api/ready` to return HTTP `503 PRODUCTION_FAIL_CLOSED`.
- **Workspace Multi-Tenant Isolation**: Every authenticated route scopes reads and writes to `req.workspaceId` extracted from the verified HMAC-SHA256 Bearer token; cross-tenant IDOR attempts return `403`/`404`.
- **Optimistic Concurrency & Idempotency**: Evidence actions, founder judgments, and experiment launches validate `expectedVersionHash` (`409 Conflict` on stale reads) and support `Idempotency-Key` replay deduplication.
- **Public Participant Isolation**: `/api/v1/public/interviews/:token` validates that the parent experiment was explicitly approved and launched by a founder (`403` otherwise) and returns only sanitized study metadata — zero decision IDs, budgets, internal criteria, or founder names.


## Phase 12.1 & Final Atlas Execution

A commit captures each changed workspace as a detached decision graph with version hashes. Monitor reconstructs a saved revision at its recorded time (canonical top-level SHA-256 verification preserves digest validity across MongoDB `$setOnInsert` key ordering). Legacy hash-only summaries cannot be replayed. The API aliases `v1.2` and `v1.3` mean previous and current; no previous state exists until the first change.

Expiry jobs run through one bounded consumer in `server.ts`, while the interactive sweep remains available on demand. Database selection honors `MONGODB_DB_NAME`, then the `MONGODB_URI` path segment, defaulting to `founderops`. When MongoDB Atlas is active, mutating HTTP routes serialize writes and await `{ writeConcern: { w: "majority" } }` durability before sending HTTP `2xx` acknowledgements or SSE broadcasts (rolling back in-memory state and returning `503` on database failure, then recovering automatically on reconnect). Concurrent multi-writer updates use optimistic `revision` compare-and-swap with reload-and-replay on `app_state`, while append-only audit records (per-workspace SHA-256 hash chain) and historical snapshots are persisted to `audit_events` and `graph_snapshots` with adaptive inline compaction and a hard `413` `DocumentSizeLimitError` boundary below MongoDB's 16 MB BSON limit. See [`docs/ATLAS_FINAL_VERIFICATION.md`](./ATLAS_FINAL_VERIFICATION.md).
