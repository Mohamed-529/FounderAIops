# FounderOps Execution Phases

- **Phase 1: Audit & Foundation (Completed & Verified)**
  - Inspect repository, Stitch design artifacts, and environment.
  - Establish approved architecture: TypeScript modular monolith on Node.js / Express / Zod with MongoDB Atlas persistence.
  - Verification: `npm run lint` and `npm run build` pass cleanly.

- **Phase 2: Contracts, Domain Entities & Validation (Active)**
  - Implement complete `/api/v1/*` REST contracts with Zod validation.
  - Define domain entities, workspace scoping, lifecycle state machines, version preconditions, and idempotency keys.
  - Implement MongoDB persistence layer with test isolation.
  - Verification: Automated schema and contract tests pass.

- **Phase 3: Persistence, Auth & Durable Jobs**
  - Implement MongoDB connection manager, immutable versioning, audit logging, and durable job worker runner.
  - Verification: Integration tests for persistence and job state transitions pass.

- **Phase 4: Hypothesis Compiler & Evidence Verification**
  - Implement AI-powered assumption extraction (`gemini-3.5-flash-lite`), bounded SSRF-safe evidence reader, and exact-excerpt provenance verification.
  - Verification: Gold evidence extraction and contradiction review tests pass.

- **Phase 5: Experiments & Adaptive Public Interviews**
  - Implement scoped expiring interview tokens (`/i/:token`), consent capture, adaptive follow-up generation, response persistence, and withdrawal handling.
  - Verification: End-to-end interview submission and response propagation tests pass.

- **Phase 6: Deterministic Rules & Graph Regression Engine**
  - Implement typed acceptance rule evaluation, DAG cycle detection, topological traversal, snapshot comparison (`v1.2` vs `v1.3`), and regression cascade propagation.
  - Verification: Regression gold tests (withdrawal, expiry, unaffected branch preservation) pass 100%.

- **Phase 7: Frontend Route & State Integration**
  - Wire React application to `/api/v1/*` endpoints across all 5 routes (Overview, Decisions, Experiments, Monitor, Public Interview).
  - Verification: Full user journey browser verification.

- **Phase 8: Creative Frontend Hooks & Motion**
  - Implement the 5 signature frontend hooks (Overview 3D/2.5D core, Decisions commitment-to-assumption trace, Experiments response pipeline, Monitor regression cascade, Interview adaptive flow).
  - Verification: Reduced-motion compliance and interaction responsiveness tests.

- **Phase 9: Security, Quality & Benchmark Evaluation**
  - Evaluate false PASS rate, review latency, and rule accuracy against baseline tasks.
  - Verification: Automated security scan and accessibility (axe) audits.

- **Phase 10: Production Deployment & Documentation**
  - Finalize production readiness, public installation docs, architecture diagrams, and release notes.
  - Verification: Live deployment health check.
