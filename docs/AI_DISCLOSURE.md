# AI Disclosure Report — FounderOps

## Model Inventory & Billing Status

| Component | Model | SDK / API | Data Retention (`store`) | Free-Tier Eligible | Estimated Paid Runtime Cost |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Decision Assumption & Criteria Extraction (`POST /api/v1/decisions/extract`) | `gemini-3.5-flash-lite` | `@google/genai` `ai.interactions.create` | `store: false` | Unverified | Unknown |
| Hybrid 4-Class Evidence Semantic Fallback (`POST /api/v1/evidence/classify`) | `gemini-3.5-flash-lite` | `@google/genai` `ai.interactions.create` | `store: false` | Unverified | Unknown |
| Adaptive Non-Leading Interview Follow-Up (`POST /api/v1/public/interviews/:token/response`) | `gemini-3.5-flash-lite` | `@google/genai` `ai.interactions.create` | `store: false` | Unverified | Unknown |

> All AI calls are executed exclusively server-side using `process.env.GEMINI_API_KEY`. No API keys are exposed to the browser, and billing depends on provider and account settings.

---

## Deterministic vs. AI Responsibility Matrix

| System Capability | Handled By | Why |
| :--- | :--- | :--- |
| Dependency graph traversal, cycle detection, topological cascade | **100% Deterministic** (`regression.ts`) | Business governance requires reproducible, auditable state transitions with cryptographic SHA-256 snapshot hashes. |
| Acceptance criteria thresholds (`2/3 FAIL` vs `3/3 PASS`) | **100% Deterministic** (`app.ts`, `regression.ts`) | Prevents LLM arithmetic hallucinations from approving under-evidenced decisions. |
| Exact excerpt offsets | Deterministic | Checks whether a quote occurs in the supplied source. |
| Known prompt injection, contradiction, and explicit hedge detection | **100% Deterministic First** (`classifier.ts`) | Runs before Gemini is ever invoked; Gemini can **never** override a deterministic injection block or contradiction. |
| Uncategorized novel phrasing classification (`AMBIGUOUS` with 0 regex hits) | **Hybrid Gemini + Confidence Gate** (`classifyEvidenceHybrid`) | Elevates cross-vertical semantic generalization from `0.3936` macro-F1 (deterministic-only on novel phrasing) to **`1.0000` macro-F1** on the untouched Fresh Blind Set #2 (`n = 28`) while requiring calibrated confidence `>= 0.78` to leave `AMBIGUOUS`. |
| Founder decision sign-off & external experiment launch | **100% Human-Gated** | AI can draft targeted revalidation experiments, but **cannot** approve decisions or launch external participant outreach. |

---

## Live Verification & Zero Simulated AI Policy

- **No Simulated AI Success**: FounderOps never fabricates fake Gemini outputs or silently fakes AI telemetry.
  - Phase 12.1 and Phase 13 verified live extraction (`135 in / 321 out / 456 total` tokens, `1,693 ms`), semantic fallback (`201 in / 55 out / 256 total` tokens, `9,783 ms`), and contextual adaptive interview follow-up (`861 ms`, `adaptiveSource: "gemini"`) on `gemini-3.5-flash-lite` with `store: false`. Billing/free-tier quota status remains owner-verified.
  - If `GEMINI_API_KEY` is absent in local development, deterministic fail-closed safeguards transparently report `source: "deterministic"` or `adaptiveSource: "contextual"` rather than pretending an AI call succeeded.
  - In `NODE_ENV=production`, startup **fails closed** (`PRODUCTION_FAIL_CLOSED`) if `GEMINI_API_KEY` is missing.
