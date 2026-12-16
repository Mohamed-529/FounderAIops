# Human Judgment & Decision Governance Report — FounderOps

## Core Governance Principle

FounderOps treats AI as a **continuous evidence auditor and research assistant**, never as an autonomous executive. High-stakes financial commitments and external customer outreach always require **explicit, version-bound human founder sign-off**.

---

Evidence PASS leaves the decision pending review. A founder sends `actionType: "approve"` and `expectedVersionHash` to the judgment endpoint. A stale hash returns 409. Disputes and unmet thresholds block approval. A new approval is required following regression. An override records OVERRIDDEN, and experiment launch is a separate action.

## 1. Enforced Human-in-the-Loop Controls

| Control | Technical Enforcement | Verified In |
| :--- | :--- | :--- |
| **Version-Bound Founder Judgment** | `POST /api/v1/decisions/:id/judgment` checks `expectedVersionHash` against live `computeDecisionVersionHash(decision)`. If underlying evidence changed since the founder opened the decision, the API rejects with **`HTTP 409 STALE_VERSION_PRECONDITION`** and returns `currentVersionHash`. | `phase9.test.ts` Test #4 |
| **Mandatory Override Rationale** | Selecting `actionType: "override"` without a substantive founder rationale fails Zod/server validation (`HTTP 400`). Overrides are visibly flagged (`OVERRIDDEN`) and persisted in `auditEvents` with actor attribution. | `phase9.test.ts` Test #4 |
| **Stale Approval Invalidation** | When verified evidence supporting an `APPROVED` decision is withdrawn, disputed, or expires past `expiresAt`, the regression engine deterministically revokes the stale approval (`APPROVED -> REVALIDATION`) and cascades `PAUSED` to dependent downstream decisions (`DEC-02`) while preserving independent branches (`DEC-03`). | `regression.test.ts`, `benchmark.ts` (`REG-01..12`), Live HTTP E2E |
| **Hard Founder Gate Before External Launch** | Auto-generated targeted revalidation experiments (`EXP-05`) are created in `AWAITING APPROVAL` draft status only. Accessing `/api/v1/public/interviews/:token` for an unapproved experiment is blocked with **`HTTP 403`**. Launching requires `POST /api/v1/experiments/:id/launch` with `{ founderSignature, snapshotVersion }`, which persists an immutable `approvalSnapshot` record. | `phase9.test.ts` Test #5, Live HTTP E2E |
| **Evidence Challenge & Acceptance Auditability** | Founders can accept, reclassify (`VERIFIED` / `WITHDRAWN` / `DISPUTED`), or record a persisted challenge note (`POST .../challenge`) with optimistic concurrency protection; every action writes an immutable entry to `auditEvents`. | `phase9.test.ts` Test #4 |

---

## 2. Human-Safe AI Abstention

Rather than forcing a risky binary `PASS`/`FAIL` classification on ambiguous customer feedback:
- **Deterministic Hedge Guard**: Explicit deferrals (`"let me check with my partner"`, `"maybe next quarter"`, `"depends on integrations"`) immediately abstain to `AMBIGUOUS` with `0` AI calls.
- **Calibrated Confidence Threshold**: Even when live `gemini-3.5-flash-lite` is invoked for novel phrasing, any `SUPPORTING` or `CONTRADICTORY` prediction with confidence `< 0.78` is automatically downgraded back to `AMBIGUOUS` for human review.
- **Measured Safety Outcome**: **`0.00%` False PASS rate** across Gold (`n = 48`), Holdout (`n = 40`), Fresh Blind Set #1 (`n = 30`), and Fresh Blind Set #2 (`n = 28`) — **0 false passes across 146 evaluated samples**.

---

## 3. Immutable Audit Trail

Every human judgment, evidence reclassification, experiment launch, and participant withdrawal records:
- Unique event ID (`AUD-...`)
- Workspace ID (`ws-...`)
- Authenticated actor identity (`req.auth.founderName`)
- Action type & structured summary
- ISO-8601 timestamp
- Cryptographic SHA-256 graph snapshot hash (`v1.2`, `v1.3`, `rev-N`) for point-in-time historical verification.
