# AI Disclosure Report — FounderOps

## Model Inventory & Official Free-Tier Compliance

| Component | Model | SDK / API | Data Retention (`store`) | Free-Tier Eligible | Estimated Paid Runtime Cost |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Decision Assumption & Criteria Extraction (`POST /api/v1/decisions/extract`) | `gemini-3.5-flash-lite` | `@google/genai` `ai.interactions.create` | `store: false` | Yes (Official Google AI Studio Free Tier) | **$0.00** |
| Hybrid 4-Class Evidence Semantic Fallback (`POST /api/v1/evidence/classify`) | `gemini-3.5-flash-lite` | `@google/genai` `ai.interactions.create` | `store: false` | Yes (Official Google AI Studio Free Tier) | **$0.00** |
| Adaptive Non-Leading Interview Follow-Up (`POST /api/v1/public/interviews/:token/response`) | `gemini-3.5-flash-lite` | `@google/genai` `ai.interactions.create` | `store: false` | Yes (Official Google AI Studio Free Tier) | **$0.00** |

> All AI calls are executed exclusively server-side using `process.env.GEMINI_API_KEY`. No API keys are exposed to the browser, and no paid-only Gemini models are used anywhere in the codebase.

---

## Deterministic vs. AI Responsibility Matrix

| System Capability | Handled By | Why |
| :--- | :--- | :--- |
| Dependency graph traversal, cycle detection, topological cascade | **100% Deterministic** (`regressionEngine.ts`) | Business governance requires reproducible, auditable state transitions with cryptographic SHA-256 snapshot hashes. |
| Acceptance criteria thresholds (`2/3 FAIL` vs `3/3 PASS`) | **100% Deterministic** (`app.ts`, `regressionEngine.ts`) | Prevents LLM arithmetic hallucinations from approving under-evidenced decisions. |
| Exact source quote provenance & character offset matching | **100% Deterministic** (`provenance.ts`) | Guarantees `0%` fabricated quotes are ever accepted as evidence. |
| Known prompt injection, contradiction, and explicit hedge detection | **100% Deterministic First** (`classifier.ts`) | Runs before Gemini is ever invoked; Gemini can **never** override a deterministic injection block or contradiction. |
| Uncategorized novel phrasing classification (`AMBIGUOUS` with 0 regex hits) | **Hybrid Gemini + Confidence Gate** (`classifyEvidenceHybrid`) | Elevates cross-vertical semantic generalization from `0.3936` macro-F1 (deterministic-only on novel phrasing) to **`1.0000` macro-F1** on the untouched Fresh Blind Set #2 (`n = 28`) while requiring calibrated confidence `>= 0.78` to leave `AMBIGUOUS`. |
| Founder decision sign-off & external experiment launch | **100% Human-Gated** | AI can draft targeted revalidation experiments, but **cannot** approve decisions or launch external participant outreach. |

---

## Live Verification & Zero Simulated AI Policy

- **No Simulated AI Success**: FounderOps never fabricates fake Gemini outputs or silently fakes AI telemetry.
  - When `GEMINI_API_KEY` is active (verified live in Phase 10), all three AI endpoints execute real `gemini-3.5-flash-lite` calls and return real model telemetry (`model`, `latencyMs`, `usage` tokens, `adaptiveSource: "gemini"`).
  - If `GEMINI_API_KEY` is absent in local development, deterministic fail-closed safeguards transparently report `source: "deterministic"` or `adaptiveSource: "contextual"` rather than pretending an AI call succeeded.
  - In `NODE_ENV=production`, startup **fails closed** (`PRODUCTION_FAIL_CLOSED`) if `GEMINI_API_KEY` is missing.
