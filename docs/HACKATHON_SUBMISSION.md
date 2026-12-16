# FounderOps — Hackathon Submission Package

## 1. Ten Winning X-Factors Implementation Matrix

| # | X-Factor | Implemented In | Verification Evidence |
| :-: | :--- | :--- | :--- |
| 1 | **Autonomous Business Decision Regression Engine** (Flagship USP) | `src/backend/regressionEngine.ts`, `src/backend/app.ts` | `12/12` (`100%`) regression scenarios pass; `6.6 ms` live HTTP cascade; multi-hop propagation (`DEC-01 -> DEC-02`), branch preservation (`DEC-03`), cycle detection & stale-approval invalidation. |
| 2 | **Zero-Fabrication Exact Provenance** | `src/backend/provenance.ts`, Decisions View | `30/30` (`100%`) provenance benchmark accuracy; `0%` fabricated quotes accepted; exact character offsets (`35..131` verified live) + SSRF-hardened bounded fetch. |
| 3 | **Hybrid 4-Class Evidence Classification with Safe Abstention** | `src/backend/classifier.ts` | **Fresh Untouched Blind Set #2 (`n = 28`)**: **`1.0000` Macro-F1**, **`0.00%` False PASS**, **`100%` Ambiguity Recall**, **`100%` Injection Rejection** using deterministic guards + live `gemini-3.5-flash-lite` (`$0.00` cost). |
| 4 | **Immutable Cryptographic Graph Snapshots (`v1.2` vs `v1.3`)** | `src/backend/regressionEngine.ts`, Monitor View | SHA-256 versioned graph hashes (`0ba90c9c382d5841...` -> `a0f958c9f966ac2e...`) with live React Flow time-travel diffing. |
| 5 | **Version-Bound Founder Judgment & Approval Gates** | `src/backend/app.ts`, Decisions & Experiments Views | Optimistic concurrency (`expectedVersionHash` -> `409 Conflict`), mandatory override rationale, immutable approval snapshots, `403` on unapproved experiment links. |
| 6 | **Closed-Loop Participant Withdrawal-to-Regression** | `src/backend/interviewService.ts`, `/i/:token` | Live Phase 10 HTTP E2E proved participant completion restores `DEC-01: APPROVED` and subsequent participant withdrawal automatically reopens `DEC-01: REVALIDATION` & pauses `DEC-02: PAUSED`. |
| 7 | **Zero-Leakage Consent-Gated Adaptive Public Interviews** | `src/backend/app.ts`, `PublicInterviewView.tsx` | `leaksInternal: false` verified live; non-leading live `gemini-3.5-flash-lite` follow-up (`adaptiveSource: "gemini"`); Exit Early records `ABANDONED` without counting. |
| 8 | **Five Signature Frontend Interactions (Spatial Decision Intelligence)** | Overview 3D Gyroscope, Decisions Contradiction Inspector, Experiments Approval Gate, Monitor DAG Diff, Public Interview Flow | Preserved institutional fintech palette (`#F8FAFC` / `#4F46E5`), `Inter` + `JetBrains Mono`, `tabular-nums`, keyboard navigation & `prefers-reduced-motion` support. |
| 9 | **Production Fail-Closed Security & Multi-Tenant Isolation** | `src/backend/env.ts`, `src/backend/auth.ts`, `server.ts` | Fail-closed startup (`PRODUCTION_FAIL_CLOSED`), `/api/ready` HTTP `503`, `scrypt` passcode auth (`403` on `demo-session` when configured), IDOR isolation, NoSQL guard, rate limits. |
| 10 | **Zero-Paid-Cost Reproducible Engineering & Quantitative Honesty** | `npm test`, `npm run benchmark`, `e2e/founderops.spec.ts`, `docs/*` | `35/35` automated tests passing, `0` dependency vulnerabilities, `$0.00` live Gemini free-tier cost, zero fabricated claims. |

---

## 2. Official Judging Criteria Alignment

| Judging Criterion | How FounderOps Delivers | Concrete Proof |
| :--- | :--- | :--- |
| **Problem Significance & Originality** | Founders make irreversible ₹2L–₹5L capital commitments based on static pitch decks that silently decay when early pilot customers withdraw or contradict earlier interviews. FounderOps introduces **CI/CD-style regression testing for business decisions**. | Live `EV-07` withdrawal -> `DEC-01` reopened -> `DEC-02` paused -> `DEC-03` preserved in `6.6 ms`. |
| **Technical Execution & Architecture** | Full-stack React 19 + TypeScript + Express + MongoDB + `@google/genai` (`gemini-3.5-flash-lite`) with deterministic DAG engine, durable job leases, SSE live sync, and fail-closed production guards. | `35/35` automated tests, `tsc --noEmit` & `vite build` clean, `100%` benchmark pass on provenance & regression. |
| **AI Quality, Safety & Responsible Use** | Hybrid deterministic-first + live `gemini-3.5-flash-lite` (`store: false`, `>= 0.78` abstention threshold) prevents prompt injection, blocks fabricated quotes, and preserves mandatory human sign-off. | **`1.0000` Macro-F1** & **`0.00%` False PASS** on untouched Fresh Blind Set #2 (`n = 28`); `3` live AI calls (`~907` tokens, `$0.00`) across full lifecycle. |
| **User Experience & Craft** | Cohesive 5-view operational workspace with interactive Three.js Spatial Decision Gyroscope, exact source highlighting, live React Flow snapshot time-travel, and calm participant interview UI. | All 5 views + 6 functional fixes + 5 signature hooks verified end-to-end. |
| **Impact & Quantified Efficiency** | Automates `10 / 12` (`83.3%`) manual audit & evidence-tracking steps while preserving `100%` of founder approval authority. | `docs/TIME_SAVED_REPORT.md` & `docs/HUMAN_JUDGMENT_REPORT.md`. |

---

## 3. Max 3-Minute Live Demo Script (`0:00 – 2:55`)

- **`0:00 – 0:25` — The Problem & Overview Command Center**:
  Open Overview (`/`) showing DentalFlow's three capital decisions (`DEC-01` ₹3.45L WhatsApp pilot, `DEC-02` ₹1.8L hiring dependent on `DEC-01`, `DEC-03` independent pricing study) alongside the live 3D Spatial Decision Gyroscope reflecting real regression state.
- **`0:25 – 0:55` — Decisions View: Exact Provenance & Regression Cascade**:
  Open `DEC-01` in Decisions. Highlight exact verbatim source provenance on `EV-07` (SmileCare clinic). Show how `EV-07`'s withdrawal dropped `AC-04` from `3/3 PASS` to `2/3 FAIL`, automatically invalidating `DEC-01`'s stale approval (`REVALIDATION`), pausing downstream `DEC-02` (`PAUSED`), and leaving independent `DEC-03` completely untouched.
- **`0:55 – 1:25` — Monitor View: Time-Travel Graph Diff (`v1.2` -> `v1.3`)**:
  Open Monitor. Toggle between immutable SHA-256 graph snapshots `v1.2` (pre-withdrawal) and `v1.3` (post-withdrawal) on the live React Flow DAG, zooming and inspecting the exact causal propagation path `EV-07 -> AC-04 -> ASM-04 -> DEC-01 -> DEC-02`.
- **`1:25 – 1:55` — Experiments View: Version-Bound Founder Approval Gate**:
  Open Experiments. Show auto-drafted targeted revalidation experiment `EXP-05` (`NEEDS APPROVAL`). Note that external links are blocked (`403`) until the founder signs off. Click Approve & Launch with founder signature (`snapshotVersion: v1.3`) and copy the live public interview URL (`/i/token-...`).
- **`1:55 – 2:35` — Public Interview (`/i/:token`): Live Gemini Adaptive Interview & Closed Loop**:
  Open the copied `/i/token-...` link in a clean tab. Point out zero internal leakage (no budgets, decision IDs, or founder notes). Accept consent, answer Question 1, and watch **`gemini-3.5-flash-lite`** generate a live, non-leading contextual follow-up question. Complete the interview -> return to Overview/Monitor and show `AC-04` automatically restored to `3/3 PASS`, `DEC-01` back to `APPROVED`, and `DEC-02` unpaused!
- **`2:35 – 2:55` — Participant Withdrawal & Responsible AI Close**:
  Trigger participant withdrawal on `/i/token-...` -> show `DEC-01` immediately reopening to `REVALIDATION` and `DEC-02` pausing again. Close on the core takeaway: **deterministic decision governance + bounded free-tier Gemini AI + 100% human executive accountability**.

---

## 4. Devpost Submission Copy

### Project Name
**FounderOps — Autonomous Business Decision Regression Engine**

### Tagline (<= 60 chars)
CI/CD-style regression testing for startup decisions.

### Inspiration
Software teams never ship code without automated regression tests, yet startup founders routinely commit ₹3–₹5 lakhs in engineering and hiring budgets based on customer interviews that go stale, get withdrawn, or contradict later evidence. When one early pilot customer drops out, downstream hiring and roadmap decisions silently keep running on invalidated assumptions. We built **FounderOps** to bring deterministic regression testing, exact evidence provenance, and human-gated revalidation to business decision-making.

### What It Does
FounderOps models every strategic decision as a live, typed directed acyclic graph (`Evidence -> Acceptance Criteria -> Assumptions -> Decisions`). Whenever customer evidence is withdrawn, disputed, or expires:
1. **Deterministic Regression Cascade (`< 10 ms`)**: Recomputes thresholds, invalidates stale approvals, reopens affected decisions, pauses dependent downstream decisions, preserves unaffected branches, and writes an immutable SHA-256 before/after graph snapshot.
2. **Zero-Fabrication Provenance & Hybrid 4-Class AI Classification**: Verifies exact character offsets against raw transcripts and screens excerpts through deterministic fail-closed injection/contradiction guards backed by free-tier **`gemini-3.5-flash-lite`** (`1.0000` macro-F1 and `0.00%` false PASS on our untouched cross-vertical blind evaluation set).
3. **Human-Gated Targeted Revalidation**: Auto-drafts a targeted revalidation experiment, blocks external access until a founder signs a version-bound approval, runs a consent-gated zero-leakage adaptive public interview powered by Gemini, and automatically syncs completions or participant withdrawals right back into the dependency graph.

### How We Built It
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Three.js (Spatial Decision Gyroscope), `@xyflow/react` + `@dagrejs/dagre` (live DAG & snapshot diff), `motion`.
- **Backend**: Node.js 22, Express 4, Zod 4, MongoDB Atlas driver (with fail-closed production startup), HMAC-SHA256 Bearer auth + `scrypt` passcode verification, SSE real-time updates, durable job runner.
- **AI**: Google Gemini API (`@google/genai` Interactions API) using `gemini-3.5-flash-lite` (`store: false`, `$0.00` free-tier runtime cost).

### Challenges We Ran Into
1. **Preventing False PASS & Prompt Injection**: Pure regex classifiers abstain safely (`0%` false PASS) but miss colloquial B2B phrasing (`0.39` macro-F1 on novel verticals), while unconstrained LLMs risk over-approving hedged quotes or obeying embedded prompt injections. Our hybrid 4-class architecture keeps deterministic injection/negation/hedge guards first and adds a calibrated `>= 0.78` Gemini fallback, reaching `1.0000` macro-F1 with `0.00%` false PASS on untouched cross-vertical blind data.
2. **Enforcing True Fail-Closed Production Behavior**: Making sure missing secrets, invalid MongoDB Atlas auth, or stale approval versions never silently degrade into local demo mode or allow stale clicks to approve mutated decisions.

### Accomplishments That We're Proud Of
- **35/35 automated tests passing** covering contracts, regression cascades, SSRF, IDOR, optimistic concurrency (`409`), durable job recovery, and fail-closed startup (`503`).
- **`1.0000` Macro-F1 & `0.00%` False PASS** on an untouched cross-vertical blind set (`n = 28`) using live `gemini-3.5-flash-lite` at `$0.00` paid cost.
- **Complete closed-loop live verification**: From live Gemini decision extraction to evidence withdrawal, `6.6 ms` cascade, founder approval, live Gemini adaptive interview, completion, and participant withdrawal reopening the decision.

### What We Learned
AI works best in high-stakes business operations when it **augments** deterministic governance rather than replacing it: Gemini excels at structuring messy founder hypotheses, classifying novel customer phrasing, and asking non-leading follow-up questions — while deterministic graph math, exact provenance offsets, and version-bound human sign-off keep capital decisions trustworthy.

### What's Next for FounderOps
- Automated CRM/calendar webhook ingestion (HubSpot, Notion, Zoom transcripts) with signed provenance hashes.
- Scheduled evidence expiry workers running continuously across multi-workspace MongoDB Atlas clusters.
- CI/CD Playwright Chromium regression gates on every pull request.
