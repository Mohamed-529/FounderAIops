# RE-01–04 · FounderOps research and validation

**NO-GO for verified live release.** Local regression passed on changes based on main `9dd1bd8`. Live discovery, prospect quality and the new Gemini + Atlas workflow remain unverified. No deployment, paid billing changes or outbound email.

## RE-01 · Feasibility and references

Read [rules](RULES.md), [skills](SKILLS.md), [product](PRODUCT_SPEC.md), [architecture](SYSTEM_DESIGN.md), [UX research](SIX_PRODUCT_UX_RESEARCH.md), [release](PHASE_13_2_FINAL_RELEASE.md) and historical RESEARCH_TO_PRODUCT_AUDIT.md. Retained Express authorization, Zod validation, MongoDB driver revision checks, existing DAG traversal and founder-reviewed transitions. No new runtime dependencies.

The historical matrix names mechanisms but does not uniquely identify all winning repositories. These are source candidates inspected at the listed Git revisions. Award identity remains unconfirmed. No third-party code was copied or executed. A missing license indicates no root license established.

| GitHub owner/repository @ revision | File inspected | Dependencies and relevant idea | License |
|---|---|---|---|
| merdandt/SalesShortcut @ 599998f | lead_finder/lead_finder/agent.py | Google ADK, BigQuery. Separate discovery and merging | Missing |
| hgenix20/modelproof @ 03fece1 | src/agents/CrossModelRAGAgent.ts | Azure inference. Cross-check model claims against another source | MIT |
| bee4come/Particle-Physics-Agent @ 2158aa4 | feynmancraft_adk/agent.py | ADK. Separate planning, retrieval and validation | Apache-2.0 or MIT |
| Santhoshkumard11/WorkWizee @ aa94054 | function_app.py | Azure Functions, Jira and Bitbucket handlers. Separate execution from intent | Missing |
| JAIS0N/riskwise-multi-agent-supply-chain @ b0246dd | backend/managers/scheduler.py | Python scheduler and workflow manager. Bounded worker lifecycle | Apache-2.0 |
| ZenBen5173/docsync @ 8d5a0ae | app/api/main.py | FastAPI and SQLAlchemy. Explicit review transition | MIT |
| Zwony/RedAgent @ 997ca8c | redagent/schemas/finding.py | Pydantic typed findings only | Apache-2.0 |
| mehmetztrk/agent-time-traveler @ d9fe05f | backend/app/services/branch_service.py | Python asyncio, run service. Preserve parent state | MIT |
| mohaksnghl/lore-ai @ 1cf849b | server/agent/tools.py | Google GenAI image tool. No suitable discovery code | Missing |
| dcp857/TradeSageAI @ a69f2bf | backend/explainability_service.py | NumPy model attribution. No suitable market verifier | Missing |

## RE-02–04 · Execution contract

| Trigger and input | Source, processing and verified output | Recovery |
|---|---|---|
| Private founder submits one objective in Command Center | POST /api/v1/research validates and scopes an idempotent job. Gemini plans industry, location, constraints, budget, customer profile and queries | Invalid input rejected. Missing Gemini returns 503. One active run per workspace |
| Plan checkpoint | Google Search grounding first. Optional Tavily basic search if unavailable. Each query tries up to four HTTPS sources via existing SSRF checks and bounded downloads | Two planned queries and one gap query. No synthetic results. Failed sources skipped |
| Retrieved pages | Gemini proposes typed facts. Verify organization, exact normalized excerpt, fit term and offsets. Save URL, retrieval time, SHA-256 of normalized page and excerpt. Deduplicate hashes, flag contrary findings | Missing categories trigger bounded follow-up. Insufficient buyer and competitor coverage stops creation |
| Verified facts | Buyer qualification requires Gemini relevance, source text, organization/domain overlap, non-contrary stance and a distinct competitor host. Same-domain public role addresses only. Generate a cited hypothesis, question and measurable signal | Missing contact remains unverified. Domain matching is heuristic. Publisher claims and model interpretations do not establish customer demand |
| Valid proposal | Atomic decision, web context, open assumption, one-interview criterion, experiment, personalized drafts, audit and job result. Existing graph snapshots capture the decision | Lease ownership rechecked. Cancel stops subsequent work and publication. In-flight calls can finish |
| Founder launches experiment | Existing signed decision version issues a scoped expiring link. Separate authorization checks actor, active token and current version. Persist authorization and drafts | Email delivery BLOCKED. No sender configured. No recipient contacted. Use the single-use link with one consenting participant |
| Participant answers | Generated opening question and existing adaptive path. On completion, check supporting classification against signal and exact participant excerpt. Existing interview evidence stores answer hash | Missing answers stay pending. Failed signal check cannot pass. Unavailable validation retains answers for retry |
| Evidence changes | Research status derives recommendation from decision, session and evidence. Approval also requires matching consented completed interview and evidence hash. Existing version-bound judgment feeds Monitor | Withdrawal reopens approval. Existing dependency propagation and expiry worker remain active |

Worker polls every five seconds, one research job at a time, two attempts, seven-minute lease. Existing expiry tick recovers stale leases. Context, search results and analysis checkpoint in job payload. External reads can repeat after a crash. No automatic email sending. Existing per-workspace/global AI reservations apply, plus 25 fallback searches per UTC day across the instance. Tavily Search uses direct independent retrieval instead of paid extraction. Quotas and Google student benefits were not verified. Shared app_state size cap, single-instance assumptions and source availability still apply. Only public objectives should be submitted. Truncated, dynamic or inaccessible sites may yield incomplete research. Exact quotation establishes provenance, not truth. Numeric exposure defaults to zero until a budget is set. One supporting interview is a pilot signal, not market validation.

## Acceptance evidence

| # | Result | Evidence |
|---|---|---|
| 1 | PASS local | Fresh private founder, one objective, deduplication, cancellation and worker pickup |
| 2 | BLOCKED live | Gemini and Atlas environment variables absent. No optional Tavily key. Grounding could not be attempted with the owner's project |
| 3 | BLOCKED live | Two manual public reads succeeded, automatic competitor discovery used fixtures only |
| 4 | PASS local | Worker persisted exact citations and zero-count decision in MongoDB without transfer |
| 5 | BLOCKED live | Synthetic qualification and negative directory/name/quote tests passed. Real prospects unverified |
| 6 | PASS local | Worker created linked study, generated question and drafts from fixture responses |
| 7 | PASS local | Anonymous, cross-tenant, false authorization and stale version rejected |
| 8 | BLOCKED | Authorized draft persisted with delivery BLOCKED. No email provider |
| 9 | PASS local | Consented synthetic API response persisted as linked evidence. Live adaptive run pending |
| 10 | PASS local | Signal fixture, NEEDS REVIEW, founder approval, withdrawal and REVALIDATION |
| 11 | PASS local | Local MongoDB reconnect, expired lease recovery and second account denial. Separate two-founder process restart passed. New Atlas run pending |
| 12 | PASS local | Web-only approval returned 409. Duplicated and fabricated excerpts rejected |

**Real retrieval smoke check.** Using safeFetchText with the workspace network proxy, https://www.mongodb.com/pricing returned HTTP 200, 19,475 normalized characters, SHA-256 6a44df8bfaf94ba274b447de86e8d01f931929c235b51d4b501a4a9ef2053576. https://www.postgresql.org/ returned HTTP 200, 6,771 characters, SHA-256 4d84e9a4cbae371788fc4e970a7af66fbb7a907e33691e396c3873f8969a919a. Initial direct requests timed out. These URLs were selected manually.

**Regression.** npm test 81/81 with local MongoDB, TypeScript passed, production build passed with a React compiler dependency directive warning. Playwright 24/24 desktop, mobile and reduced motion including the missing-key blocker. The agent API test substitutes provider and page responses, uses real Express, authentication and MongoDB, and does not establish live model quality. Local --local-two passed including cleanup. The earlier Gemini extraction fix at 443869f retained strict first-threshold checks and sanitized per-founder failures. Its diagnostic tests passed 2/2. The owner previously reported both live extractions at 439 and 443 tokens and successful Atlas replay on that revision. That evidence predates web research.

**Focused scans.** Semgrep TypeScript/React/Node/OWASP packs ran 79 applicable rules on 12 files and 71 on the verifier, no errors or findings. Trivy offline runtime lockfile scan and focused secret scan found no matches. No supported misconfiguration files detected. Development dependencies excluded. These checks cannot establish absence of all defects.

## Remaining live gate

With rotated environment credentials, free-tier access confirmed and permission to create and remove an empty disposable Atlas database, run from PowerShell. The verifier uses one synthetic founder plus a control account and synthetic participant answers. It checks actual grounded output, a signed launch, blocked delivery, two Gemini follow-ups, explicit judgment, withdrawal, independent MongoDB reads and fresh process replay. It can fail if the generated hypothesis is unsupported by the test answers. It does not send email.

```powershell
$env:MONGODB_DB_NAME = 'fo_e2e_' + [guid]::NewGuid().ToString('N').Substring(0,24)
$env:FOUNDEROPS_ALLOW_TEMP_DROP = 'yes'
node --import tsx scripts/verify-combined.mjs --research
```

Here the command exited 2 before opening a database. Supply GEMINI_API_KEY and MONGODB_URI through the environment. TAVILY_API_KEY is optional. Keep production deployment, billing and judge access checks separate.
