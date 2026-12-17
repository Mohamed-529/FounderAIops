# FounderOps Phase 12.1 recovery

> **Priority 1 Verification Update**: Current release readiness is **NO-GO / BLOCKED** pending `GEMINI_API_KEY` provisioning, isolated `scripts/verify-atlas.ts` re-verification, credential rotation, public `NODE_ENV=production` deployment, and GitHub sync — automated tests now pass **69/69** and isolated Chromium E2E **15/15**. See [`docs/PRIORITY_1_RELEASE_VERIFICATION.md`](./PRIORITY_1_RELEASE_VERIFICATION.md).
>
> **Historical Atlas Verification Update (at `debb6b6`, superseded)**: Live MongoDB Atlas `8.0.40` verification passed **7/7** checks on isolated database `founderops_atlas_verify_20261217` after fixing database name resolution (`MONGODB_DB_NAME` / URI path), production no-JSON-fallback loading, `w: "majority"` HTTP write durability + outage rollback/reconnect, optimistic `revision` CAS across concurrent writers, MongoDB 8.0 `$setOnInsert` canonical snapshot hashing, append-only per-workspace SHA-256 `audit_events` & `graph_snapshots` collections, and adaptive BSON compaction (`413` overflow guard). Automated tests passed **66/66** at `debb6b6` and Chromium E2E **15/15** — see [`docs/ATLAS_FINAL_VERIFICATION.md`](./ATLAS_FINAL_VERIFICATION.md). The historical Phase 12.1 notes below remain preserved as recorded at `debb6b6`.

**Verdict (at Phase 12.1) — NO-GO for live release. GO for a local demo with synthetic data.** Baseline [0f2c9c0](https://github.com/Mohamed-529/FounderAIops/commit/0f2c9c0). This was a targeted recovery, with no new phase or full audit.

## What changed

| Area | Result and evidence |
|---|---|
| Human approval | Creation rejects preverified state. Evidence and interviews can satisfy criteria. The authenticated founder must submit approve with the current hash. Missing, stale, reviewer, disputed and ineligible requests are rejected. Overrides remain distinct. In Chromium, 4/4 PASS left DEC-01 at NEEDS REVIEW until the founder clicked Approve decision. |
| History | Changed workspaces get detached, frozen snapshots containing full decisions, evidence, criteria, assumptions, dependency references, decision hashes, capture time and a SHA-256 digest. The Monitor builds saved views at capture time and checks integrity. A restart test recovered the approved state after a contradiction and rejected an altered digest payload. Legacy summaries are excluded from replay. Demo reset retains audit, approval and graph records. Production, connected Atlas and non-demo reset requests are denied. |
| Jobs | A single startup and minute timer schedules due expiry work. Up to eight jobs per tick, 30-second leases, three attempts by default, expired lease recovery, deduplication and workspace-scoped results at GET /api/v1/jobs. Failed attempts wait for another tick. The interactive sweep remains available. |
| Contradictions | New contradictory evidence places the linked criterion in REVIEW, reopens the commitment, pauses dependents and targets revalidation. The unrelated branch stayed unchanged. |
| Accessibility | One public main landmark covers consent, progress and response states. Mobile axe-core reported no violations on the five sampled views at 390×844. Long experiment audit entries wrap within the viewport. |

## Verification

Used disposable local JSON stores, ephemeral HTTP servers and Chromium. No live customer records or mock integration claims.

- Targeted regression, closure and bug-hunt suites passed 33/33. Phase 9 passed 15/15 after replacing its synthetic baseline with a recorded test fixture. Targeted Monitor and interview browser tests passed 2/2.
- Full run passed npm run lint, npm test (58/58, zero skipped), npm run build and npm run test:e2e (15/15, desktop, mobile and reduced motion). All original test cases remain. Assertions expecting automatic approval, fabricated history or deleted approval records now check the corrected contracts.
- A subsequent browser check exposed stale summary text. After the display-only correction, TypeScript, production build and the approval click flow passed again. The concurrent development server reported a Vite hot-reload port conflict during this standalone check. HTTP and the judgment response succeeded.

## Live follow-up

- **Gemini PASS for sampled routes.** The first freight extraction returned 502 after strict output validation. The exact offending field was not captured. We bounded the requested counts and array sizes and aligned the prompt length validator with decision creation. A live retry with gemini-3.5-flash-lite returned 200 with three criteria and two assumptions. POST decisions returned 201 and local reload showed NEEDS REVIEW.
- Evidence classification returned gemini-hybrid with one model call and the parsed gemini_semantic_fallback signal. A separate synthetic consented interview returned two Gemini follow-ups and reloaded locally as COMPLETED. These checks do not establish classifier accuracy, free quota or cost.
- **Atlas BLOCKED before authentication.** The local resolver failed the SRV lookup. Using the published replica set members, the MongoDB driver reported connection refused on all three hosts. No database writes occurred. Credentials, Atlas persistence and restart recovery remain unverified.
- Follow-up regression used no live secrets. TypeScript, production build, 59/59 automated tests and 15/15 Chromium tests passed.

## Release limits

Verify persistence and recovery from an Atlas-connected environment using a disposable cluster. The application selects a fixed database name, so changing just the URI path is insufficient isolation. Current storage queues asynchronous writes to one application-state document. Use one writer. BSON size limits constrain retained history. Hashes detect changes against a trusted digest and provide no independent protection against database administrators. The built-in accounts share a deployment passcode. Establish separate identities and a retention policy before handling customer data. The 83.3% figure is a modeled step reduction. Human time savings were not measured.

## Exact changed files

This list describes the recovery commit. Superseded reports remain available in [the pre-cleanup tree](https://github.com/Mohamed-529/FounderAIops/tree/1cd59ce).

- `BUSINESS_VALUE_BENCHMARK.md`
- `CODEX_FINAL_VERIFICATION.md`
- `FINAL_RELEASE_GATE.md`
- `PHASE_12_1_RECOVERY.md`
- `PRODUCTION_READINESS_REPORT.md`
- `README.md`
- `USP_VALIDATION_REPORT.md`
- `docs/AI_DISCLOSURE.md`
- `docs/ARCHITECTURE.md`
- `docs/HACKATHON_SUBMISSION.md`
- `docs/HUMAN_JUDGMENT_REPORT.md`
- `docs/RESPONSIBLE_AI_AND_PRIVACY.md`
- `docs/TIME_SAVED_REPORT.md`
- `e2e/founderops.spec.ts`
- `server.ts`
- `src/backend/__tests__/phase10.test.ts`
- `src/backend/__tests__/phase10_closure.test.ts`
- `src/backend/__tests__/phase12_bug_hunt.test.ts`
- `src/backend/__tests__/regression.test.ts`
- `src/backend/app.ts`
- `src/backend/benchmark.ts`
- `src/backend/experiments.ts`
- `src/backend/persistence.ts`
- `src/backend/phase10_validation_runner.ts`
- `src/backend/regression.ts`
- `src/backend/schemas.ts`
- `src/backend/worker.ts`
- `src/context/FounderOpsContext.tsx`
- `src/views/DecisionMonitorView.tsx`
- `src/views/DecisionWorkspaceView.tsx`
- `src/views/ExperimentLabView.tsx`
- `src/views/PublicCustomerInterviewView.tsx`
