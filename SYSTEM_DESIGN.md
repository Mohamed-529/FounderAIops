# FounderOps System Design (TypeScript Modular Monolith)

## Architecture Overview
FounderOps is architected as a modular TypeScript monolith running on Node.js / Express, serving both the Vite single-page application and the REST API on port 3000. Persistence is maintained via MongoDB Atlas with isolated test storage for automated test suites.

## Core Entities & Schemas
- **Workspace**: Tenant container scoping all operations.
- **Decision**: Versioned business commitment with budget, timeline, lifecycle state, and audit metadata.
- **AcceptanceCriterion**: Testable threshold evaluated deterministically against evidence.
- **Evidence**: Source-backed excerpt with cryptographic content hash, provenance timestamp, and verification status.
- **Experiment**: Validation workflow linked to specific decision criteria with scoped token access.
- **AuditEvent**: Immutable record of state changes, approvals, overrides, and regression events.

## API Contracts (`/api/v1`)
- `GET /api/v1/workspace`
- `GET /api/v1/decisions`
- `POST /api/v1/decisions`
- `POST /api/v1/decisions/extract` (Gemini `gemini-3.5-flash-lite`)
- `POST /api/v1/decisions/{id}/judgment`
- `GET /api/v1/experiments`
- `POST /api/v1/experiments/{id}/launch`
- `POST /api/v1/experiments/{id}/simulate`
- `GET /api/v1/monitor/graph`
- `GET /api/v1/public/interviews/{token}`
- `POST /api/v1/public/interviews/{token}/responses`
- `POST /api/v1/public/interviews/{token}/complete`
