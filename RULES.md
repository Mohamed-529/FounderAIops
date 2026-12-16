# FounderOps Engineering & Security Rules

1. **Workspace Isolation**: All decisions, evidence, experiments, and audit events are strictly scoped to the authenticated workspace. Cross-workspace data access is prohibited and enforced at the repository query level.
2. **Immutable Versioning**: Evidence records, approval snapshots, and decision states are immutable once recorded. Updates append new version documents with cryptographic content hashes and version pointers rather than in-place mutation.
3. **Deterministic Evaluation**: AI models propose semantic interpretations, extract assumptions, and generate adaptive interview questions. All acceptance criteria and regression cascades are evaluated strictly by deterministic code against approved criteria thresholds.
4. **Human Judgment Preconditions**: Consequential decisions (Approve, Reject, Override) and experiment launches require explicit human founder action. Approvals are cryptographically bound to specific snapshot versions. Overrides mandate a non-empty written justification.
5. **No Simulated Success**: Never mock or fabricate customer responses, fake execution progress, or unsupported API integrations. Every verification must execute actual domain code and persist verifiable records.
6. **Defense in Depth**: Input payloads must be strictly validated via Zod schemas. Untrusted external web content must be sanitized and matched via exact-excerpt provenance. Rate limiting, input size limits, and SSRF prevention apply to all fetch routines.
7. **Single-Port Runtime**: The application runs as a modular TypeScript monolith on port 3000, serving both the Vite single-page application and the `/api/v1/*` Express REST endpoints.
