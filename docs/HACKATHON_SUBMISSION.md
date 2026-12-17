# FounderOps — Hackathon submission package

> Historical run. See [the current release audit](FINAL_PROJECT_AUDIT.md) for the latest verdict.

**Priority 1 release status** — **`CONDITIONAL GO` (Ready for Phase 13 deployment)**: Local regression (**69/69** automated tests, **15/15** isolated Chromium E2E, `npm run lint`, `npm run build`, `npm audit` `0` vulnerabilities), live Gemini `gemini-3.5-flash-lite` classification, and externally executed live Atlas persistence/restart/snapshot/background-job checks passed (`scripts/verify-atlas.ts`). Temporary `founderops_check_*` DB cleanup is **PENDING**, and public `NODE_ENV=production` deployment + judge URL verification are scheduled for **Phase 13** ([`docs/PRIORITY_1_RELEASE_VERIFICATION.md`](./PRIORITY_1_RELEASE_VERIFICATION.md)). Human time savings and commercial quota costs remain modeled/unmeasured.

## Ten judging mechanisms

| Mechanism | Demonstration or limit |
|---|---|
| Regression | Withdraw supporting evidence and observe the dependent branch. |
| Provenance | Compare excerpt offsets and hashes with the submitted source. |
| Classification | Deterministic checks run locally. Semantic fallback requires Gemini. |
| History | Select a saved revision. Old summaries without state cannot be replayed. |
| Judgment | Approval binds to the current decision version. A stale submission returns 409. |
| Withdrawal | Previously counted support is removed. Audit history remains. |
| Interview | Consent precedes completion. Contextual fallback is available. |
| Five views | Overview, Decisions, Experiments, Monitor and public interview. |
| Isolation | Multi-tenant signed sessions and cross-tenant `403`/`404` isolation verified locally and against live MongoDB Atlas. |
| Cost and efficiency | Workflow steps are modeled. Human savings and live costs are unknown. |

## Three-minute demo

1. **0:00–0:30** Open Decisions in a fresh local demo. Show DEC-01, the missing pilot commitment and the evidence trace. Note the paused dependent and the unrelated pricing decision.
2. **0:30–1:00** Approve and launch EXP-05 in Experiments. This authorizes an interview only. Copy the generated link.
3. **1:00–1:40** Open the link privately, consent and complete the synthetic pilot interview. Identify contextual follow-ups honestly. Claim model generation only if the response reports Gemini.
4. **1:40–2:15** Review the resulting evidence and counts. If classification is disputed, inspect it before proceeding. When all gates pass, open Judgment, Falsification & Queue, show NEEDS REVIEW and click **Approve decision**. Verify APPROVED.
5. **2:15–3:00** Withdraw the supporting response. Compare the saved approved revision with Current in Monitor. Show the reopened decision, paused dependent and unchanged branch. Historical replay uses revisions recorded during this demo.

## Devpost Submission Copy

### Project Name
**FounderOps — Autonomous Business Decision Regression Engine**

### Tagline (<= 60 chars)
CI/CD-style regression testing for startup decisions.

### Inspiration
Software teams never ship code without automated regression tests, yet startup founders routinely commit ₹3–₹5 lakhs in engineering and hiring budgets based on customer interviews that go stale, get withdrawn, or contradict later evidence. When one early pilot customer drops out, downstream hiring and roadmap decisions silently keep running on invalidated assumptions. We built **FounderOps** to bring deterministic regression testing, exact evidence provenance, and human-gated revalidation to business decision-making.

### What it does

FounderOps links evidence to acceptance criteria, assumptions and business decisions. It checks excerpts, flags contradictions, monitors expiry and drafts targeted revalidation studies. Founders judge the commitment and approve each external launch. The graph records what changed and which dependencies need review.

### Implementation and limits

React and Express share one TypeScript application. Deterministic rules control counting and regression. Gemini can propose hypotheses, classify ambiguous text and generate follow-ups when available. Local checks use isolated storage. The production configuration enforces fail-closed MongoDB Atlas `w: "majority"` durability without JSON fallback. See [final Atlas verification](./ATLAS_FINAL_VERIFICATION.md) and [Phase 12.1 recovery](./PHASE_12_1_RECOVERY.md) for the release decision.
