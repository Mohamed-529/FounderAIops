# FounderOps final project audit

**NO-GO for public submission.** Billing, credential rotation and public deployment with judge access remain unverified. The original audit covered `07cfbcc` and its follow-up fixes. Scores below remain unchanged.

## Combined live workflow closed — owner evidence

**PASS 8/8.** The owner ran `scripts/verify-combined.mjs` externally against live Gemini and Atlas. The terminal results confirm extraction (430 tokens), classification (258 tokens), exact provenance with explicit founder approval and signed launch, two Gemini follow-ups and interview completion, Atlas persistence and historical approval, fresh-process restart and graph replay, temporary database removal, and unchanged original `founderops` contents. See the [Phase 13 evidence table](PHASE_13_RELEASE_REPORT.md#owner-executed-combined-live-workflow). This documentation update involved no independent rerun.

## Evidence and scoring

These are engineering judgments out of 100. Scores above 90 require repeatable end-to-end evidence, 75–89 indicates local coverage with material limits, and lower scores flag missing release evidence. No official external rubric or weighting was supplied. The mapping uses PRODUCT_SPEC, RULES, PHASES, SYSTEM_DESIGN, the recovery and release reports, and HACKATHON_SUBMISSION. The original phase list stops at 10. UX and later integrity work are covered by the fusion matrix and subsequent tests.

| Category | Score | Evidence and limits |
|---|---:|---|
| Architecture and maintainability | 84 | Typed single-port React/Express service. Repaired clean installation. Strict unused-symbol check passed. Large route and persistence files still complicate review. |
| Product and five core modules | 88 | Working local graph, evidence checks, judgment, interview and revalidation flow. Live participant research still needs verification. |
| Agent intelligence and judgment | 80 | Real Gemini SDK paths in app.ts and classifier.ts. Deterministic validation, fallback and founder controls. No fresh model accuracy or outage measurements. |
| APIs, storage and queues | 82 | Restart, stale writers, signed revisions, compaction, expiry leases and retries covered locally in atlas_persistence_guards and phase10_closure. Owner verified live Atlas persistence and replay. |
| Security, isolation and privacy | 80 | Phase 9/12 negative tests, consent fixes and isolated public requests. Shared founder passcode and unconfirmed rotation limit access assurance. |
| Five screens and performance | 85 | Chromium route tests, mobile axe and width assertions. No real-device, screen reader or field latency study. |
| Workflow and recovery | 86 | Local isolation, 409 conflicts, rejection, three-hop cascade, tamper checks and failed exit retry. Combined live workflow passed externally. |
| Cost, business value and submission | 65 | Documented estimates, disclosure, privacy and demo materials. No billing proof, independent timing study or verified public judge journey. |

## Product and judging coverage

The USP is regression of business commitments when evidence changes. The **Evidence Gate** checks exact source offsets and hashes. The **Commitment Firewall** separates evidence PASS from version-bound founder approval. The **Autonomous Experiment Runner** drafts a study and waits for signed launch before issuing a public link. The **Decision Dependency Graph** supports saved revisions and non-mutating simulation. The **Autonomous Business Decision Regression Engine** reopens the affected branch on withdrawal, contradiction or expiry and preserves unrelated decisions. See provenance.ts, experiments.ts, app.ts, regression.ts and worker.ts. Old summary-only records cannot reconstruct missing state.

The agent combines model proposals with deterministic tools. Hypothesis extraction and follow-ups use Gemini interactions, hybrid classification can use the model, and a bounded worker checks expiry. Human judgment controls commitment and external launch. A contextual answer is fallback evidence only. The service does not independently recruit customers.

| Submission mechanism | Evidence and winner mechanism |
|---|---|
| Regression | RiskWise dependency cascade and LORE scheduled recovery tested locally |
| Provenance | ModelProof exact matching, including altered and fabricated quotes |
| Classification | RedAgent injection and falsification checks. Owner verified live classification in one workflow. Broader semantic accuracy remains unmeasured |
| History | Time-Traveler saved replay, duplicate labels and hash rejection |
| Judgment | DocSync stale conflict and Particle Physics Agent threshold and cycle checks |
| Withdrawal | Counted evidence removed once, dependent branch reopened. History retained, withdrawal is not erasure |
| Interview | SalesShortcut consent and contextual follow-up available. Owner verified two live Gemini follow-ups |
| Five views | Linear command palette, GLIDR exposure, Dovetail highlights, Strella study details, Datadog graph history and Outset public consent |
| Isolation | Signed sessions and cross-workspace denial tested. Public judge access unverified |
| Cost and efficiency | WorkWizee models 10 of 12 steps automated. Two human gates remain. No measured human time savings |

Innovation rests on traceable reopening of stale decisions. Practical impact is avoiding commitments based on invalid support. Technical execution, UX and responsible AI have local evidence. Presentation, free access and actual savings require external evidence. AI_DISCLOSURE.md and RESPONSIBLE_AI_AND_PRIVACY.md describe limits.

## Confirmed fixes

- Restored the complete npm lock after clean installation failed on omitted platform dependencies. Removed unused legacy @types/dagre and an unused validation binding while retaining its request. Kept both package managers' lockfiles and design references.
- Rejected answers before consent. Checked eligibility before classifying completion and rejected changed answer sets. Avoided requesting a fourth model question. Increased generated evidence ID entropy, corrected UTC labels and stopped describing disputed responses as confirmations.
- Direct public visits no longer bootstrap a founder demo workspace. Founder links require an existing session. Failed exit now offers retry. Mobile coverage checks all five views, successful exit after failure and absence of founder calls.
- Disabled API caching and framework disclosure, protected interview referrers, returned a bounded JSON parse error and required a configured HTTPS production origin for share links. External browser runs no longer request workspace reset. Local stores are process-specific.
- Restored graph attribution, escaped HTML title entities for parser coverage and used native Vite config paths. Scanned pipeline contrast after the entrance animation completed.
- Deferred Decisions, Experiments and Monitor bundles until navigation. The main JS chunk fell from 813.96 to 429.04 kB minified (250.90 to 131.27 kB gzip). This measures asset size, not end-user latency.

## Verification record

| Check | Result and scope |
|---|---|
| Trivy 0.77.0 filesystem | Vulnerability DB downloaded. npm and Bun locks including development dependencies, repository secret scan and misconfiguration checks. Zero reported findings. No supported infrastructure config detected. Working tree only, excluding generated output, dependencies and Git metadata |
| Semgrep 1.189.0 | TypeScript, React, Node and OWASP Top Ten registry packs. 84 applicable rules on 79 files, zero findings and zero remaining parse errors after HTML fix. Default size and file filters apply |
| Nuclei 3.11.1 | One local, read-only header template. Three GETs on loopback port 3199 to health, auth status and unauthenticated workspace. Missing no-store and framework disclosure on all three initially. Retest returned three positive JSON controls and zero policy exceptions. Missing default ignore-file warnings. No broad template library, active probes or external targets |
| Clean installation and build | npm ci, TypeScript lint, unused locals and parameters, Vite production build and npm audit passed. Zero npm advisories. Third-party module directive warnings remain |
| Automated regression | 69/69 passing, zero skipped. A prior assertion expected saving unconsented answers. Updated it to demand HTTP-equivalent 400, zero records and continued rejection at completion |
| Browser | 15/15 local Chromium tests, five views across desktop, 390 px mobile and reduced motion. Mobile axe checks cover one rendered state per route. Exit failure simulated by a single local Playwright interception |
| npm run benchmark | Provenance 30/30 with zero fabricated accepts out of ten. Fixture classification 88/88 including 40 holdout. Regression 12/12. Median automated decision audit 0.2315 ms locally. These are deterministic fixtures, not live Gemini accuracy or human savings |

## Remaining release checks

1. Rotate previously disclosed credentials and verify least-privilege access. Shared passcodes across seeded identities are suitable only for isolated demonstrations. Do not onboard unrelated customers until identity-specific authentication is provisioned.
2. Confirm Gemini free-tier eligibility, available quota, billing and Atlas tier. This workflow does not establish cost or cover separate concurrent-writer and worker recovery scenarios.
3. No public deployment requested or attempted. Judge HTTPS access, no-cost passcode flow and public interview reachability remain unverified. Confirm the official judging rubric, final video and submission links before release.

Local tests and limited scans cannot exclude all defects. Historical reports remain evidence for their cited revisions only.
