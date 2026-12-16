# Phase 11.1 — Six-Product UX & Interaction Research

> **Research Integrity Notice**: Every observation below explicitly distinguishes between **(A) Directly Observed** UI patterns inspected in the six product reference screenshots (`/public/assets/aistudio/image_*.png`) and public product pages, **(B) Search-Grounded** product documentation retrieved via web search, and **(C) Inaccessible Authenticated Interiors** behind paid/private customer logins where full multi-step workflows could not be interactively traversed.

---

## 1. Linear (`https://linear.app/`)
**Role in FounderOps**: Global design system, navigation shell, keyboard-first command architecture, and tabular/list density discipline.  
**Reference Artifact**: `/public/assets/aistudio/image_b835600b.png`

### Directly Observed & Search-Grounded Capabilities
- **Observed (`image_b835600b.png`)**: Ultra-clean light-mode SaaS workspace built on neutral off-white/slate surfaces, crisp `1px` hairline borders, compact left navigation sidebar (`Inbox`, `My issues`, `Views`, `Roadmaps`, `Teams`, `Favorites`), subtle icon + text active highlight without heavy shadows, structured filter bar (`Status is any of ...`), scannable tabular rows with monospace keys (`GA-5`, `MOB-1`, `SALES-3`), right-aligned inspection panel, and restrained single semantic accents.
- **Search-Grounded (`https://linear.app/`)**: Global `Cmd/Ctrl + K` command palette, keyboard chord navigation, sub-100ms instant state transitions, cycle/roadmap timelines, and strict elimination of decorative visual clutter.
- **Inaccessible Behind Login**: Live authenticated Linear team workspace configuration, live GitHub/Slack sync rules, and multi-workspace admin billing panels.

### >= 5 UX Strengths
1. **Crisp neutral surface discipline**: Hairline `1px` borders separate content regions cleanly without heavy drop shadows or card-within-card nesting.
2. **Monospace identifiers paired with scannable titles**: Placing `ID` (`DEC-01`) alongside title and aligned right-hand numeric metadata creates effortless vertical scanning.
3. **Zero wasted chrome**: Top action bars expose only contextual view toggles, filters, and primary creation actions—no decorative status toys.
4. **Universal keyboard command bar (`Cmd/Ctrl + K`)**: Power users can jump directly to any issue, view, or workflow action without lifting hands off the keyboard.
5. **Contextual split-pane detail discipline**: Right-hand summary rail provides immediate metadata visibility without leaving the primary list.
6. **Typographic restraint**: Tight line-heights, `tabular-nums` alignment on counts/dates, and disciplined font weights create authority without loud colors.

### >= 3 Patterns Unsuitable for FounderOps
1. **Nested multi-team collapsible trees**: Linear manages dozens of engineering teams; early-stage founders operate 1–3 strategic workspaces and need direct 4-view navigation (`Overview`, `Decisions`, `Experiments`, `Monitor`).
2. **Hover-revealed secondary actions on rows**: High-stakes financial commitment overrides and evidence disputes require explicit, always-discoverable controls—never hidden hover-only buttons.
3. **Engineering sprint/backlog metaphor**: "Backlog / Triage / Todo" encourages shipping tasks blindly, whereas FounderOps intentionally *blocks* execution until deterministic evidence thresholds pass.
4. **Desktop-window chrome imitation**: Web apps inside browsers must never mimic macOS traffic lights (`image_b835600b.png` top-left).

### Strongest Transferable Mechanism
- **Restrained Neutral Shell + `Cmd/Ctrl + K` Global Command Menu**: Fast keyboard-accessible workspace navigation across decisions, acceptance criteria, evidence sources, experiments, and monitor nodes.

### Why It Belongs in FounderOps
- Establishes immediate commercial credibility across all 4 authenticated screens and eliminates visual bloat so founders focus exclusively on commitment risk and evidence gaps.

---

## 2. GLIDR (`https://www.glidr.ai/`)
**Role in FounderOps**: Overview / Command Center (`CommandCenterView.tsx`) risk triage, idea-to-evidence alignment, and capital exposure framing.  
**Reference Artifact**: `/public/assets/aistudio/image_296a906f.png`

### Directly Observed & Search-Grounded Capabilities
- **Observed (`image_296a906f.png`)**: Project-centric workspace tracking `Experiment Velocity`, breakdown across `Plan / Test / Analyze` phases (`At Risk`, `Past Due`), `Invalidated to Validated ratio`, and explicit linking between `Canvas`, `Experiments`, and `Evidence`.
- **Search-Grounded (`https://www.glidr.ai/`)**: Evidence-based product management connecting business model assumptions, customer discovery interviews, experiments, and validation/invalidation ratios to prevent building unvalidated ideas.
- **Inaccessible Behind Login**: Live GLIDR authenticated Kanban/experiment board interactions and multi-member team scoring setups.

### >= 5 UX Strengths
1. **Explicit validation vs. invalidation ratios**: Forces teams to confront failing evidence rather than hiding behind vanity activity metrics.
2. **Risk & past-due surfaced above the fold**: `At Risk` and `Past Due` counts appear immediately in the hero metrics strip.
3. **Structured lifecycle stages (`Plan → Test → Analyze`)**: Makes clear where each validation initiative currently sits in the evidence pipeline.
4. **Portfolio + single-initiative focus**: Connects high-level readiness indicators directly to the active experiment/decision requiring intervention.
5. **Clear separation between assumptions and evidence**: Prevents founders from treating unverified beliefs as validated proof.

### >= 3 Patterns Unsuitable for FounderOps
1. **Saturated neon cyan/royal-blue gradients (`image_296a906f.png`)**: Heavy saturated sidebar/header gradients compete with semantic red/amber risk alerts and feel dated against modern enterprise SaaS.
2. **"0.00/wk" velocity metrics**: Treating customer discovery as a speed/velocity contest encourages rushing interviews instead of demanding falsifiable proof thresholds.
3. **Floating chat widget over primary metrics**: Bottom-right Intercom-style chat bubble obscures right-edge workspace data.

### Strongest Transferable Mechanism
- **Risk-First Portfolio Triage + Exposure-Linked Readiness Matrix**: Connecting capital at risk (`₹`), reopened/failing criteria, pending human gates, and ranked attention queue directly to individual decision dossiers.

### Why It Belongs in FounderOps
- Replaces the flashy dark-mode 3D spinning crystal in the Overview hero with a genuinely useful, light-first **Decision Risk & Exposure Matrix** that helps founders answer *"What money is at risk right now, why, and what unblocks it?"* within 5 seconds.

---

## 3. Dovetail (`https://dovetail.com/`)
**Role in FounderOps**: Decision Workspace (`DecisionWorkspaceView.tsx`) split-pane source-linked evidence investigation, highlighting, and adjudication.  
**Reference Artifact**: `/public/assets/aistudio/image_99e404db.png`

### Directly Observed & Search-Grounded Capabilities
- **Observed (`image_99e404db.png`)**: Document/transcript pane paired side-by-side with coded tag annotations (`Positive`, `Negative` mapped directly to highlighted inline spans across customer quotes), contextual breadcrumb trail (`Mobile app research / Notes / Interview #2: Blake`), and lightweight inline automation/action menu.
- **Search-Grounded (`https://dovetail.com/`)**: Research repository linking tagged customer verbatim excerpts directly to insights, themes, and product decisions so teams can always verify exact source context behind any conclusion.
- **Inaccessible Behind Login**: Live Dovetail video scrubbing, workspace tag taxonomy editor, and multi-researcher real-time cursor presence.

### >= 5 UX Strengths
1. **Side-by-side split-pane trace**: Users never lose sight of the thesis/criteria while inspecting raw verbatim customer quotes.
2. **Inline semantic text highlighting (`<mark>`)**: Color-coded span highlights make positive vs. negative/withdrawn customer statements instantly visible without reading walls of plain text.
3. **Strict provenance anchoring**: Every tag/claim stays anchored to speaker, timestamp, and exact transcript line.
4. **Right-margin annotation alignment**: Tag classifications align cleanly beside the quoted passage rather than burying metadata in modals.
5. **Progressive disclosure on secondary tools**: Summaries and deep audits remain accessible cleanly without overwhelming the primary reading flow.

### >= 3 Patterns Unsuitable for FounderOps
1. **Transcript-only sentiment counting (`Positive 12 / Negative 13`)**: Counting sentiment counts does not enforce deterministic acceptance gates (`>= 3 verified pilot commitments`) or prevent false passes on ambiguous quotes.
2. **Video-overlay floating picture-in-picture windows**: Floating webcam frames obscure underlying evidence controls on desktop/mobile viewports.
3. **Unstructured open tagging**: Founders need deterministic mapping from evidence records (`EV-04`, `EV-07`) to structured criteria (`AC-01`..`AC-04`), not ad-hoc folksonomy tags.

### Strongest Transferable Mechanism
- **Split-Pane Causal Criterion-to-Quote Investigation**: Clicking any deterministic acceptance criterion on the left dynamically spotlights and scrolls/filters the contributing `<mark>`-highlighted source quotes, SHA-256 hashes, challenge/reclassify actions, and human disagreement resolution on the right.

### Why It Belongs in FounderOps
- Fixes the tab-switching friction in the old Decision Workspace by keeping Evidence & Criteria visible side-by-side on desktop (`1280px+`) so source verification is immediate.

---

## 4. Strella (`https://www.strella.io/`)
**Role in FounderOps**: Experiment Lab (`ExperimentLabView.tsx`) structured interview pipeline, real response verification, and evidence theme synthesis.  
**Reference Artifact**: `/public/assets/aistudio/image_65c15ca7.png`

### Directly Observed & Search-Grounded Capabilities
- **Observed (`image_65c15ca7.png`)**: Clear study brief paired with crisp structured study parameters (`AI Interview`, `Online`, duration/incentive) and direct launch/join call action with clear readiness checks.
- **Search-Grounded (`https://www.strella.io/`)**: AI-moderated customer research platform structuring research objectives into discussion guides, verified participant responses, quote-backed theme synthesis, and clear completion progress tracking.
- **Inaccessible Behind Login**: Authenticated Strella discussion guide builder, live participant screening, and video-clip export tooling.

### >= 5 UX Strengths
1. **Crystal-clear study objective framing**: Separates study purpose and key operational parameters (`Method`, `Duration`, `Target`, `Success Criteria`) cleanly at the top.
2. **Structured study metadata strip**: Concise icon + short label metadata tells reviewers immediately how an experiment runs without reading paragraphs.
3. **Action-oriented readiness state**: Clearly surfaces whether prerequisites are complete before launching an interview link.
4. **Direct traceability from question to synthesis**: Links participant answers back to structured research goals.
5. **Clean single primary CTA hierarchy**: Keeps participant-link issuance and activation unambiguous.

### >= 3 Patterns Unsuitable for FounderOps
1. **Heavy split full-bleed electric-blue marketing card (`image_65c15ca7.png`)**: Marketing-style blue blocks fatigue analytical operators reviewing multiple experiments sequentially.
2. **Auto-synthesized themes without response provenance**: Strella emphasizes speed of synthesis; FounderOps must display *only* genuine persisted response evidence and never invent themes or synthetic participant quotes when `responsesCurrent === 0`.
3. **Mandatory webcam/microphone hardware setup**: Unnecessary friction for B2B text/structured adaptive interviews in FounderOps `/i/:token`.

### Strongest Transferable Mechanism
- **End-to-End Validation Pipeline + Genuine Response Synthesis**: Combining the 5-stage Living Evidence Pipeline (`Gap → Approval → Responses → SHA-256 Verify → Criterion Result`) with response-level quote inspection, honest theme frequency derived from persisted evidence only, and a one-click jump to launch targeted revalidation when criteria fail.

### Why It Belongs in FounderOps
- Turns `Experiment Lab` from a static form + disabled URL box into an operational validation workstation where founders track how close an experiment is to unblocking a reopened decision.

---

## 5. Datadog (`https://www.datadoghq.com/`)
**Role in FounderOps**: **Flagship** Decision Monitor (`DecisionMonitorView.tsx`) interactive dependency topology, search + facet filtering, cascade impact inspection, and historical snapshot diffing.  
**Reference Artifact**: `/public/assets/aistudio/image_b04ced73.png`

### Directly Observed & Search-Grounded Capabilities
- **Observed (`image_b04ced73.png`)**: Datadog Service Catalog Map combining **(1) Top search & view switcher** (`List | Map`, `Search for ...`), **(2) Left scrollable facet sidebar** (`Service Origin`, `Telemetry Type`, `Type`, `Infra Type` with checkboxes and exact live item counts), **(3) Center interactive directed dependency topology** using clear status halos (red critical ring around incident nodes vs. healthy muted branches), and **(4) Right slide-over detail inspector** displaying selected node ownership, active incidents (`SEV-1`, `SEV-3`), deployment SHAs, and drill-down CTAs.
- **Search-Grounded (`https://www.datadoghq.com/`)**: Distributed dependency tracing, blast-radius isolation, version deployment comparison, and real-time incident propagation telemetry.
- **Inaccessible Behind Login**: Live Datadog authenticated APM live-tail logs, custom monitor threshold editors, and proprietary customer telemetry streams.

### >= 5 UX Strengths
1. **Left Facet Rail with Live Counts**: Instantly slices complex graphs by entity type, severity, or impact branch without writing code.
2. **Query Search Bar Above Canvas**: Allows instant isolation of specific nodes (`EV-07`, `AC-04`, `DEC-01`) inside crowded topologies.
3. **`List | Map` Dual-Mode Parity**: Guarantees keyboard/screen-reader accessibility and tabular inspection alongside visual topology exploration.
4. **Right Contextual Node Inspector Drawer**: Keeps topology visible while surfacing incident chain, deployment/snapshot hashes, blast radius, and direct remediation actions.
5. **Visual Incident Ring Isolation**: Immediately separates cascading broken dependencies (crimson) from healthy unaffected branches (muted slate/emerald).
6. **Version/Deployment SHA Anchoring**: Links failures directly to concrete snapshot changes (`v1.2 → v1.3`).

### >= 3 Patterns Unsuitable for FounderOps
1. **Circular uniform icon-ring nodes**: Identical circles obscure the 4 distinct semantic layers in FounderOps (`Evidence → Criterion → Assumption → Decision`). Typed rectangular cards with top semantic rules make causality readable at a glance.
2. **Dense 30+ facet checkbox taxonomy**: Too complex for business founders; FounderOps needs 3 focused facet groups (`Impact Branch`, `Graph Layer`, `Health State`).
3. **Dense micro-telemetry sparklines inside inspector**: Latency percentiles (`p50/p95/p99`) add engineering noise where founders need `Before vs. Current` snapshot status, `Affected vs. Unaffected` capital impact (`₹`), What-If simulation, and Expiry Sweep.

### Strongest Transferable Mechanism
- **Telemetry-Grade Blast Radius Console**: Combining query search + faceted left filter rail + interactive Dagre-laid directed graph (`ReactFlow`) + animated sequential cascade (`900–1500ms`, `prefers-reduced-motion` aware) + `Before/After` snapshot diff + right-hand Node Inspector with What-If simulator and autonomous expiry sweep.

### Why It Belongs in FounderOps
- Directly answers the core FounderOps promise: *"When one piece of evidence expires or withdraws, which commitments break, how much capital is exposed, and which unrelated commitments stay safely intact?"*

---

## 6. Outset (`https://outset.ai/`)
**Role in FounderOps**: Public Customer Interview (`PublicCustomerInterviewView.tsx`) `/i/:token` participant experience.  
**Reference Artifact**: `/public/assets/aistudio/image_27586abf.png`

### Directly Observed & Search-Grounded Capabilities
- **Observed (`image_27586abf.png`)**: Warm, approachable human-centered aesthetic, crisp single-question prompt cards (`"What do you associate with this brand?"`), clean progress bars, gentle typography, and adaptive interviewer calibration framing (`Exploration`, `Rapport`, `Empathy`, `Speed`).
- **Search-Grounded (`https://outset.ai/`)**: AI-moderated qualitative interviews designed around distraction-free single-question pacing, adaptive follow-ups anchored to what the respondent just shared, respectful completion/exit flows, and participant privacy.
- **Inaccessible Behind Login**: Authenticated Outset enterprise study dashboard, multilingual audio transcription controls, and recruitment panel integrations.

### >= 5 UX Strengths
1. **Single-question focused viewport**: Eliminates intimidating multi-field survey fatigue so participants give thoughtful qualitative answers.
2. **Calm, neutral, trust-building aesthetic**: Soft neutral surface palette lowers participant defensiveness and avoids leading/salesy visual bias.
3. **Adaptive conversational pacing**: Signals clearly when the AI interviewer is asking a tailored follow-up based on the participant's previous response.
4. **Accessible touch-friendly controls**: Generous padding, readable typography (`>=16px` focus), and clear primary vs. secondary (`Skip`, `Exit`) separation.
5. **Respectful boundary transparency**: Clear consent disclosure and ability to pause/exit or withdraw at any moment.

### >= 3 Patterns Unsuitable for FounderOps
1. **Floating decorative avatars/audio waves (`image_27586abf.png` hero collage)**: Marketing collage visuals distract real B2B interview respondents from answering candidly.
2. **Exposed interviewer trait sliders (`Exploration / Rapport / Empathy`)**: Participants should never see backend interviewer tuning metadata or internal metrics.
3. **Auto-completing partial dropouts**: FounderOps explicitly enforces **Exit Early (`ABANDONED`, `0` credit)** vs. **Completed** vs. **Withdrawn** so abandoned sessions never inflate pilot counts.

### Strongest Transferable Mechanism
- **Distraction-Free Single-Question Adaptive Flow with Explicit Consent & Withdrawal States**: Clean mobile-first interview card, honest `Question N of 3` progress, genuine backend Gemini follow-ups, `Skip`, `Exit (ABANDONED)`, `Complete`, and self-service `Withdraw my response`, with zero founder-private leakage.

### Why It Belongs in FounderOps
- External B2B customers clicking `/i/:token` judge the startup's credibility by this screen alone; an Outset-caliber calm flow increases honest pilot completion while preserving strict audit integrity.
