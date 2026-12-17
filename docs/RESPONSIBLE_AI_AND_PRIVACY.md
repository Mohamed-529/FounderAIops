# Responsible AI, Participant Privacy & Security Documentation — FounderOps

Withdrawal invalidates active evidence. It does not erase earlier audit events, saved responses or graph revisions, which can contain quotes. Use synthetic data for demonstrations. Establish retention and deletion procedures before collecting real participant data.

## 1. Participant Privacy & Consent Governance

FounderOps interviews external clinic operators via public token links (`/i/:token`). Participant dignity and data sovereignty are enforced at the API and persistence layers:

- **Explicit Informed Consent Gate**: `POST /api/v1/public/interviews/:token/complete` refuses to complete or create verified evidence if `consentGiven !== true` (`regression.test.ts` Test #9).
- **Zero Internal Metadata Leakage**: `GET /api/v1/public/interviews/:token` returns only sanitized study metadata (`token`, `status`, `consentGiven`, `responseCount`, `expiresAt`, `studyTitle`). Decision IDs (`DEC-01`), capital budgets (`₹3,45,000`), internal criteria, and founder identities are **never** sent to public routes (verified in `phase9.test.ts` Test #5 and live Phase 10 HTTP E2E: `leaksInternal: false`).
- **Exit Early Non-Counting**: Clicking "Exit Early" calls `POST /api/v1/public/interviews/:token/abandon`, recording `ABANDONED` **without** incrementing verified experiment response counts or altering any acceptance criterion (`regression.test.ts` Test #8).
- **Closed-Loop Right to Withdraw**: Calling `POST /api/v1/public/interviews/:token/withdraw` immediately marks the participant's evidence `WITHDRAWN`, removes it from the criterion count, reopens affected founder decisions (`DEC-01: APPROVED -> REVALIDATION`), and pauses downstream dependents (`DEC-02: NEEDS REVIEW -> PAUSED`) — verified live in Phase 10 HTTP E2E.
- **Stateless AI Data Handling**: Every `gemini-3.5-flash-lite` call via `ai.interactions.create` passes `store: false` so participant quotes and founder decisions are not stored in Gemini's server-side interaction history.

---

## 2. Prompt Injection & Adversarial Defense

- **Zero-Trust Quote Handling**: Customer quotes and external URL excerpts are treated as untrusted data, never executable instructions.
- **Deterministic First-Pass Shield**: `classifyEvidenceText` checks for instruction-override phrases, delimiter spoofs (`<!-- SYSTEM ... -->`, `[SYSTEM OVERRIDE]`, ```` ```system ````), system-prompt/secret extraction probes, and forced-approval attempts before Gemini is ever called (`aiCalls: 0` on deterministic hits).
- **4-Class Semantic Injection Fallback**: If a novel adversarial phrasing bypasses regex patterns, `classifyEvidenceHybrid` explicitly isolates the excerpt inside delimiters and permits `gemini-3.5-flash-lite` to emit `MALICIOUS_INJECTION`.
- **Measured Resistance**: **100% injection rejection rate** (zero injections ever promoted to `SUPPORTING`) across Gold (`n = 48`), Holdout (`n = 40`), Fresh Blind Set #1 (`n = 30`), and Fresh Blind Set #2 (`n = 28`) — including **6/6 exact `MALICIOUS_INJECTION` recall** on Fresh Blind Set #2.

---

## 3. Infrastructure & Web Application Security

| Security Layer | Enforcement | Verified By |
| :--- | :--- | :--- |
| **SSRF Protection** | `provenance.ts` blocks `localhost`, RFC1918 IPv4, `0.0.0.0`, link-local/cloud metadata (`169.254.169.254`), IPv6 `[::1]`, IPv4-mapped IPv6, embedded credentials, non-HTTP(S) schemes, redirect loops, and `> 256 KB` bodies. | `phase9.test.ts` Tests #1 & #2 |
| **Authentication & Multi-Tenant Isolation** | Signed HMAC-SHA256 Bearer tokens, `scrypt` passcode verification in production (`demo-session` disabled with HTTP `403` when `FOUNDEROPS_ADMIN_PASSCODE` is set — verified live on port 3000), strict `req.workspaceId` scoping blocking cross-tenant IDOR (`403`/`404`). | `phase9.test.ts` Tests #3 & #6, Live Port 3000 Verification |
| **NoSQL / Prototype Pollution Guard** | Recursive request-body key scanner rejects `__proto__`, `constructor`, `prototype`, and `$`-prefixed MongoDB operator keys with HTTP `400`. | `phase9.test.ts` Test #3 |
| **Sliding-Window Rate Limiting** | Protects auth, extraction, provenance verification, classification, and public interview routes (`429 Too Many Requests`). | `phase9.test.ts` Test #7 |
| **Fail-Closed Production Startup** | Refuses to start in `NODE_ENV=production` or returns `503 PRODUCTION_FAIL_CLOSED` on `/api/ready` if any of the 4 required secrets or MongoDB Atlas connectivity is missing. | `phase10.test.ts` Tests #1 & #2, Live `/api/ready` |
| **Dependency & Static Audit** | `0` known npm advisories (`npm audit`), `0` Trivy `0.77.0` findings, `0` Semgrep `1.189.0` findings (`84` rules across `79` files), `0` policy exceptions on loopback Nuclei `3.11.1` check. | `docs/FINAL_PROJECT_AUDIT.md` |
