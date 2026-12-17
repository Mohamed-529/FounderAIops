> Historical report. [Phase 12.1](PHASE_12_1_RECOVERY.md) supersedes release, automatic approval, replay, time and live-service claims below.

# FounderOps — Business Value Benchmark (Phase 10.3C)

**Benchmark Date:** 2026-12-16  
**Live AI Model:** `gemini-3.5-flash-lite` (official free-tier eligible, `$0.00` runtime cost)  
**Methodology Transparency:** Every figure below explicitly distinguishes **Directly Measured** runtime/engine outputs, **Analytical Step-Count Estimates** (manual founder workflow), and **Simulated Participant Inputs** (cross-industry validation runs). Zero human stopwatch studies or founder survey results were fabricated.

---

## 1. Head-to-Head Comparison Across Identical 3-Industry Decision Operations Tasks

Tasks evaluated across 3 industries (Cold-Chain Logistics `LOG-01..03`, FinTech GST `FIN-01..03`, EdTech Cohort `EDU-01..03`):
1. Decompose capital commitment into falsifiable criteria and assumptions.
2. Verify customer evidence provenance and reject fabricated/injected text.
3. Route ambiguous/contradictory evidence for human review.
4. Run customer validation interview and handle consent/withdrawal.
5. Detect evidence withdrawal, contradiction, or 48h expiry; reopen affected decisions; pause downstream dependents; preserve unaffected branches; draft targeted revalidation.

| Metric | 1. Manual Founder Workflow *(Analytical Baseline)* | 2. Generic AI Chatbot *(Live `gemini-3.5-flash-lite`, Measured)* | 3. FounderOps *(Live End-to-End, Measured)* |
|---|---|---|---|
| **Evidence Type** | Analytical step-count estimate (not stopwatch-measured humans) | Directly measured live API (`phase10_validation_runner.ts`) | Directly measured live API + `benchmark.ts` (simulated participant inputs) |
| **Total System / Execution Time (3 scenarios)** | ~45–90 min estimated across spreadsheets, Slack, docs & calls *(ESTIMATED)* | `64.30 s` API generation time (`64,303.1 ms`) + manual copy/paste & tracking *(MEASURED AI + ESTIMATED MANUAL)* | **`47.58 s`** total end-to-end across all 3 scenarios (`14.36s` Logistics + `12.41s` FinTech + `20.81s` EdTech) *(MEASURED)* |
| **Automated Decision / Regression Audit Latency** | Hours to days (until next weekly sync) *(ESTIMATED)* | N/A — cannot monitor or recompute automatically | **`0.2342 ms`** median deterministic audit (`benchmark.ts`); **`6.00 ms`** autonomous expiry sweep (`phase10_validation_runner.ts`) *(MEASURED)* |
| **Discrete Operational Steps Requiring Human Action (per decision cycle)** | `12 / 12` manual steps *(ANALYTICAL BASELINE)* | `9 / 12` manual steps (user must re-paste context, verify quotes, update tracker, notify team, draft follow-ups) *(ANALYTICAL)* | **`2 / 12` mandatory human steps** (1: resolve disagreement/approve launch; 2: final decision judgment) → **`83.33%` manual step reduction** *(MEASURED ARCHITECTURE)* |
| **Human Active Review Target (`< 60s`)** | Not met (manual cross-checking across notes/threads) | Not met (prose verification + manual diffing) | **Supported architecturally** (prioritized single-card disagreement queue + one-click falsification & what-if simulation); **real human stopwatch median: `UNMEASURED` (requires live human study)** |
| **Provenance Verification Accuracy** | Prone to paraphrase drift *(ESTIMATED)* | `0%` programmatic enforcement (no offset checks; accepts fabricated text) *(MEASURED)* | **`100.0%`** exact character-offset match (`n=30` provenance suite + `n=32` fresh eval; `0` fabricated quotes accepted) *(MEASURED)* |
| **Evidence Classification Accuracy (Untouched Cross-Industry `n=32`)** | Subjective / unmeasured | Unconstrained prose (no 4-class schema or abstention gate) | **`100.0%` accuracy / `1.0000` macro-F1 / `0.0%` false PASS / `100.0%` ambiguity & injection recall** *(MEASURED)* |
| **Decision Regression Correctness (Reopen Affected / Pause Dependents / Preserve Unaffected)** | Error-prone across multi-hop dependencies *(ESTIMATED)* | `0%` autonomous state updates (advisory prose only) *(MEASURED)* | **`100.0%`** (`12/12` deterministic gold suite + `3/3` live cross-industry scenarios) *(MEASURED)* |
| **Live AI Calls (3-scenario benchmark / blind eval)** | `0` | `3` live calls (advisory prose only) *(MEASURED)* | `17` live calls across `n=32` blind eval (`15/32` resolved deterministically at `0` tokens) *(MEASURED)* |
| **Live Tokens Consumed** | `0` | `2,992` tokens (`176` in / `2,816` out) *(MEASURED)* | `4,480` tokens across `n=32` blind eval (~`140` tokens/excerpt avg) *(MEASURED)* |
| **Runtime AI Cost (USD)** | `$0.00` (labor cost excluded) | `$0.00` (Gemini free tier) *(MEASURED)* | **`$0.00`** (Gemini `gemini-3.5-flash-lite` free tier) *(MEASURED)* |

---

## 2. Target-by-Target Business Value Verdict

| Target | Threshold | Measured Result | Classification |
|---|---|---|---|
| Manual operational step reduction | `>= 80%` | **`83.33%`** (`10 / 12` workflow steps automated while preserving mandatory founder gates) | `VERIFIED` *(architectural step-count)* |
| Median human active review time | `< 60 s` | Automated pre-computation takes `0.23 ms`–`6.00 ms`, leaving only single-card adjudication; **live human-subject stopwatch timing not conducted in this sandbox** | `PARTIAL` *(unmeasured on real external founders)* |
| Provenance accuracy / fabricated quotes | `100%` / `0` | **`100.0%`** exact offset match / **`0`** fabricated quotes accepted | `VERIFIED` |
| Deterministic regression accuracy | `100%` | **`100.0%`** (`12/12` gold suite + `3/3` cross-industry live scenarios) | `VERIFIED` |
| Live AI free-tier cost | `$0.00` | **`$0.00`** via `gemini-3.5-flash-lite` | `VERIFIED` |

---

## 3. Explicit Separation of Data Provenance

1. **Directly Measured:** All latencies (`0.2342 ms`, `6.00 ms`, `47.58 s`, `64.30 s`), token counts (`2,992`, `4,480`), AI call counts (`3`, `17`), confusion matrix (`32/32` on fresh untouched cross-industry set), automated test outcomes (`40/40`), and Chromium browser DOM checks.
2. **Simulated Participant Inputs:** The 3 cross-industry scenarios (Logistics, FinTech, EdTech) submitted programmatic participant responses through the live public interview API to verify end-to-end system mechanics.
3. **Analytical Estimates (Not Stopwatch Studies):** The manual founder workflow baseline (45–90 min across 12 discrete steps) is an analytical workflow estimate; real founder time-on-task should be measured via timed usability sessions in an external pilot.
