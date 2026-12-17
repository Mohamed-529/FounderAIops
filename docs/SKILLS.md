# FounderOps Engineering Skills & Repository References

## Overview
This registry indexes verified open-source patterns and TypeScript libraries adopted across FounderOps development.

## Inspected Repositories & Adopted Patterns (Phase 2 & Beyond)

1. **Express & TypeScript Backend Architecture**
   - *Reference:* https://github.com/expressjs/express (MIT License) & https://github.com/colinhacks/zod (MIT License)
   - *Inspected Files:* `package.json`, typings, middleware patterns.
   - *Adopted Pattern:* Modular Express router architecture with strict request validation via Zod middleware, centralized error handling, and workspace tenant scoping.

2. **MongoDB Document Modeling & Persistence**
   - *Reference:* https://github.com/Automattic/mongoose (MIT License) / MongoDB Node Driver
   - *Inspected Files:* Connection pooling, immutable document versioning, tenant filtering.
   - *Adopted Pattern:* Repository pattern with isolated test storage (in-memory MongoDB / collection resetting) and immutable version snapshotting.

3. **Graph Traversal & Deterministic Rules**
   - *Reference:* https://github.com/python/cpython (graphlib topological sorting concept implemented in TypeScript)
   - *Adopted Pattern:* Typed directed acyclic graph (DAG) dependency traversal for decision regression cascades.
