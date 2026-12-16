# FounderOps Phase 12.1 recovery

**Verdict — NO-GO for live release. GO for a local demo with synthetic data.** Baseline [0f2c9c0](https://github.com/Mohamed-529/FounderAIops/commit/0f2c9c0). This was a targeted recovery, with no new phase or full audit.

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
- Gemini **BLOCKED** without GEMINI_API_KEY. Atlas restart and job durability **BLOCKED** without MONGODB_URI. Model availability, free quota, production readiness and no-cost judge access remain unverified.

## Release limits

Verify live extraction, classification and follow-ups plus persistence and recovery in a disposable Atlas deployment. Current storage queues asynchronous writes to one application-state document. Use one writer. BSON size limits constrain retained history. Hashes detect changes against a trusted digest and provide no independent protection against database administrators. The built-in accounts share a deployment passcode. Establish separate identities and a retention policy before handling customer data. The 83.3% figure is a modeled step reduction. Human time savings were not measured.

## Exact changed files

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
