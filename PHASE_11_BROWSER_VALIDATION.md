# Phase 11.3 — Chromium Browser Validation & Before/After Audit

## 1. Visual Before-vs-After Comparison (`/docs/screenshots/before/` → `/docs/screenshots/after/`)

All screenshots were captured directly from the live Express + React application running on `http://127.0.0.1:3000` using Playwright + headless Chromium, and inspected visually via `view_file`.

| Surface | Before (`docs/screenshots/before/`) | After (`docs/screenshots/after/`) | Inspected Evidence Files |
| :--- | :--- | :--- | :--- |
| **01 Overview (Command Center)** | Dark WebGL slab/Three.js stage (`01_overview_desktop.png`) contrasted abruptly against white KPI cards; header carried extra `Remix` / `Device` chrome. | Light-first GLIDR **Portfolio Risk & Exposure Canvas** (`DecisionExposureCanvas.tsx`) embedded inside a crisp white analytical frame (`#FFFFFF` / `#F8FAFC`), paired with `Search ⌘K` in the Linear shell, dynamic domain-agnostic triage copy, and compact mobile `+ New` CTA (`01_overview_mobile.png`, clean unclipped header). | `docs/screenshots/before/01_overview_desktop.png`, `01_overview_mobile.png` → `docs/screenshots/after/01_overview_desktop.png`, `01_overview_1920.png`, `01_overview_1280.png`, `01_overview_tablet.png`, `01_overview_mobile.png` |
| **02 Decisions (Workspace)** | Left rail, details, and source evidence required tab switching or wrapped metadata at compact desktop widths (`1280px` originally overflowed by `38px`). | Dovetail-style **persistent split-pane investigation** on desktop (`xl:` side-by-side decomposition + sticky Evidence & Source Trace), `<mark>`-highlighted verbatim customer excerpts with SHA-256 provenance, tightened `lg:w-60` decision rail, and wrapped metadata (`ev.affects · ev.timestamp`) yielding `0px` horizontal overflow at `1280px` and `390px`. | `docs/screenshots/before/02_decisions_desktop.png`, `02_decisions_mobile.png` → `docs/screenshots/after/02_decisions_desktop.png`, `docs/screenshots/after/02_decisions_mobile.png` |
| **03 Experiments (Lab)** | Experiment cards compressed titles awkwardly on `390px` mobile and lacked inline revalidation drafting + grounded response-level synthesis. | Strella-inspired 5-stage Living Evidence Pipeline, dual quantitative readiness & participant progress bars, inline `+ Draft revalidation` builder wired to `POST /api/v1/experiments`, grounded Response-Level Evidence & Recurring Signals (strictly `0` fake signals when responses = `0`), and `flex-col md:flex-row` card stacking preventing mobile word squeeze. | `docs/screenshots/before/03_experiments_desktop.png`, `03_experiments_mobile.png` → `docs/screenshots/after/03_experiments_desktop.png`, `docs/screenshots/after/03_experiments_mobile.png` |
| **04 Monitor (Flagship DAG)** | Right inspector drawer crowded over DAG space and MiniMap; lacked telemetry search & facet filtering; node cascade order referenced hardcoded IDs. | Datadog-inspired 3-column telemetry canvas (`188px` collapsible Left Facet Filter Rail + center Dagre/ReactFlow 4-layer DAG with compact `126×82` MiniMap + `316px` Right Node Inspector), top search filter bar, `v1.2`/`v1.3` snapshot comparison, What-If Withdrawal Simulator, Autonomous Expiry Sweep, and dynamic branch computation with zero hardcoded domain IDs. | `docs/screenshots/before/04_monitor_desktop.png`, `04_monitor_mobile.png` → `docs/screenshots/after/04_monitor_desktop.png`, `04_monitor_1920.png`, `04_monitor_tablet.png`, `04_monitor_mobile.png` |
| **05 Public Interview (`/i/:token`)** | Contained animated decorative SVG visual companion and founder-adjacent wording. | Outset-inspired calm single-question light canvas (`max-w-lg`), neutral `"Workflow Research Study"` banner, explicit voluntary consent checkbox, optional organization field, fast `motion.main` step transitions honoring `useReducedMotion()`, `>=44px` touch targets across all 5 viewports, and zero internal metrics leaked. | `docs/screenshots/before/05_interview_desktop.png`, `05_interview_mobile.png` → `docs/screenshots/after/05_interview_desktop.png`, `docs/screenshots/after/05_interview_mobile.png` |

---

## 2. Five-Viewport Responsive Matrix (`25 / 25` Passing)

Executed across `1920×1080`, `1440×900`, `1280×720`, `768×1024`, and `390×844` on all 5 views (`overview`, `decisions`, `experiments`, `monitor`, `interview`):

| Viewport | Views Checked | Horizontal Overflow (`scrollWidth > clientWidth`) | Founder Header Height | Public Interview Min Button Height | Runtime `pageErrors` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `1920×1080` (Wide Desktop) | 5 / 5 | `false` (`0 / 5`) | `56px` | `44px` | `0` |
| `1440×900` (Standard Desktop) | 5 / 5 | `false` (`0 / 5`) | `56px` | `44px` | `0` |
| `1280×720` (Compact Laptop) | 5 / 5 | `false` (`0 / 5`) | `56px` | `44px` | `0` |
| `768×1024` (Tablet) | 5 / 5 | `false` (`0 / 5`) | `56px` | `44px` | `0` |
| `390×844` (Mobile) | 5 / 5 | `false` (`0 / 5`) | `56px` | `44px` | `0` |

> **Favicon 404 Elimination**: Added an inline SVG data-URI favicon in `index.html`, eliminating the browser console `GET /favicon.ico 404` resource error observed during initial runs.

---

## 3. End-to-End Non-Dental Logistics Scenario Execution (Freight Cold-Chain)

Executed end-to-end in headless Chromium against the live Express server (`POST /api/v1/decisions/extract`, `POST /api/v1/decisions`, `POST /api/v1/experiments`, `POST /api/v1/experiments/:id/launch`, `GET/POST /i/:token`, `POST /api/v1/public/interviews/:token/withdraw`, Monitor telemetry, and optimistic locking):

1. **AI Commitment Extraction (`POST /api/v1/decisions/extract`)**:
   - Run 1 (`13:38:42Z`): Live Gemini returned structured extraction `"Cold-Chain Telemetry Deployment"` cleanly.
   - Run 2 (`13:48:28Z`): Upstream Gemini returned transient `503` high-demand capacity error; FounderOps **failed closed** with HTTP `500` rather than silently substituting fake AI output (exact upstream reliability constraint documented).
2. **Dependent Logistics Decision Creation**:
   - Created parent `DEC-04` (`Cold-Chain Telemetry Rollout`, `₹3,20,000`, criterion `AC-41`) and dependent `DEC-05` (`Fleet Insurance Rider Update`, referencing `DEC-04`) via `POST /api/v1/decisions` (`201`, `201`).
3. **Inline Study Draft & Version-Bound Launch**:
   - Opened Experiment Lab in browser, drafted & launched `Freight Hub Dispatcher Pilot Study` targeting `DEC-04` / `AC-41` (`Approve & launch`), and verified persisted `LIVE` state + active `/i/:token` invite URL.
4. **Zero-Leakage Public Interview Gate (`/i/:token`)**:
   - Inspected DOM text on `/i/freight-hub-pilot`: `0` internal financial metrics, risk ratings, or acceptance counts leaked (`step4_zeroPublicLeak: true`).
5. **Adaptive Outset 3-Step Completion**:
   - Submitted voluntary consent as `Metro Freight Hub`, completed Q1, Q2, and Q3 adaptive follow-up cleanly -> verified `AC-41` advanced to `3 / 3 PASS` (`step5_interviewCompletedAndCountIncremented: true`).
6. **Participant Withdrawal & Selective Regression Cascade**:
   - Triggered participant withdrawal (`POST /api/v1/public/interviews/:token/withdraw`) -> verified `DEC-04` reopened, dependent `DEC-05` marked for `REVALIDATION`, and unaffected sibling `DEC-03` remained preserved. Verified Datadog Monitor search filter & What-If Withdrawal Simulator in browser UI.
7. **Stale Version Concurrency Protection**:
   - Submitted stale `expectedVersionHash` -> backend rejected with HTTP `409 Conflict` (`step7_staleVersionRejected409: true`).

---

## 4. Six Original Stitch Fixes & Five Signature Hooks Verification

| Item | Verified Behavior | Result |
| :--- | :--- | :--- |
| **Fix 1** | Decision Workspace splits commitment decomposition, deterministic criteria, and clickable `<mark>` verbatim evidence quotes without losing criteria alignment | PASS |
| **Fix 2** | Experiment Lab binds study stages and progress dynamically to the real linked decision & criterion (`0` hardcoded mismatches) | PASS |
| **Fix 3** | Decision Monitor renders 4-layer hierarchical Dagre + ReactFlow causality (`Evidence → Criteria → Assumptions → Decisions`) + snapshot comparison (`v1.2` vs `v1.3`) | PASS |
| **Fix 4** | What-If Withdrawal Simulator & Autonomous Expiry Sweep calculate live downstream branch impact dynamically for any workspace scenario | PASS |
| **Fix 5** | Public Interview separates `ABANDONED` (uncounted), `COMPLETED` (counted), and `WITHDRAWN` (triggers regression cascade) with voluntary consent | PASS |
| **Fix 6** | Gate overrides, DocSync disagreement resolutions, and RedAgent falsification persist version-bound (`expectedVersionHash`) audit trails | PASS |
| **Hook 1** | GLIDR light-first Portfolio Risk & Exposure Canvas (`DecisionExposureCanvas.tsx`) interactively reflects live decision states | PASS |
| **Hook 2** | Dovetail `<mark>` criterion-to-quote spotlighting & SHA-256 evidence provenance | PASS |
| **Hook 3** | Strella Living Evidence Pipeline + inline `+ Draft revalidation` + grounded Response-Level Synthesis | PASS |
| **Hook 4** | Datadog Search/Facet Telemetry Monitor + `900–1500ms` cascade replay + `ReducedMotion` instant mode | PASS |
| **Hook 5** | Outset calm single-question respondent flow + `Cmd/Ctrl + K` global Command Palette | PASS |

---

## 5. Accessibility, Keyboard, Reduced-Motion & Performance Telemetry

- **Keyboard & Landmarks**:
  - `Control+k` opens global Command Palette cleanly (`commandPaletteOpenedViaShortcut: true`) and navigates directly to matching decisions/quotes (`hasMarkHighlight: true`).
  - Landmarks verified on founder shell: `<nav>` = `1`, `<header>` = `1`, `<main>` = `1`.
  - `unnamedButtons` = `0` across audited views (monitor status dot moved outside the accessible button label).
- **Reduced Motion**:
  - Verified cascade replay completion under `emulateMedia({ reducedMotion: 'reduce' })` (`replayWorkedWithReducedMotion: true`).
- **Measured Chromium Performance (`Command Center`, warm server)**:
  - **FCP**: `396 ms`
  - **LCP**: `396 ms`
  - **CLS**: `0.00053`
  - **DOM Interactive**: `24 ms`
  - **Load Event**: `198 ms`
  - **DOM Node Count**: `441`
  - **Production Bundle Sizes (`npm run build`)**: `389.1 KB` JS gzip (`1,705.5 KB` raw) · `12.0 KB` CSS gzip (`80.6 KB` raw)
  - **Lighthouse CLI**: `NOT AVAILABLE` in sandbox container (`lighthouse` CLI binary is not installed; raw Chromium `PerformanceObserver` & bundle metrics above are reported directly without synthetic score fabrication).
