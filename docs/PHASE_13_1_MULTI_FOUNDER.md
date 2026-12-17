# Phase 13.1 — Multi-founder workspaces

Based on AI Studio commit `f80868d`. **Local integration passed. Live two-founder Gemini and Atlas verification is blocked.** No deployment, external customer database access or existing founder edits occurred during this work.

## Using the feature

Open `/?signin` and choose **Create a founder account**. This route also works in local demo mode. A founder receives one empty workspace. Authentication reuses the stamp reveal. Use the profile menu to sign out. In production, keep the existing legacy passcode and signing secret private.

- `POST /api/v1/auth/register` accepts only founderName, email and password. Names require 2–80 characters. Email is trimmed and lowercased. Passwords require 12–128 characters. A duplicate returns 409. The server assigns UUIDs, ownership and founder role.
- `POST /api/v1/auth/login` accepts email and password or the existing passcode field. Passwords use asynchronous scrypt (N=32768, r=8, p=3), a random 128-bit salt and a 256-bit digest. Responses contain a signed bearer and public identity only.
- `POST /api/v1/auth/logout` revokes one session and disconnects its event streams. Session IDs are unique, expire after 12 hours and revocations persist. Pre-upgrade tokens lacking session IDs require a fresh login. The browser uses memory-only tokens and authorization headers for streams. The old query parameter remains for API compatibility. Avoid logging URLs containing bearer or interview tokens.
- To enable the fixture-only judge sandbox set FOUNDEROPS_JUDGE_PASSCODE to a separate secret of at least 12 characters. Use `judge@founderops.invalid`. Its first login copies bundled example decisions and experiments without live workspace tokens, URLs, responses or audit events. This is one shared demo workspace. Never share the legacy passcode with judges.
- Registration and login allow 5 and 20 requests per IP per minute by default, per process. Only enable FOUNDEROPS_TRUST_PROXY=1 behind one trusted proxy that replaces forwarding headers. FOUNDEROPS_AI_PER_DAY and FOUNDEROPS_AI_GLOBAL_PER_DAY default to 30 and 200 model attempts per UTC day. Zero denies model calls. Public responses charge the owning workspace. Reservations count failures. Deterministic classification does not consume a slot.

## Acceptance evidence

| # | Result | Observed evidence |
|---|---|---|
| 1 | PASS | Registration, wrong password rejection, sign-in, logout, expiry, independent active session and revoked token denial |
| 2 | PASS | Two generated identities, distinct empty workspaces, separate versions and activity |
| 3 | BLOCKED | Both local users created decisions, supplied exact evidence, explicitly approved, launched signed experiments and completed consented interviews with contextual fallback. Live model extraction, classification and adaptation for both require credentials |
| 4 | PASS | Mismatched identity, workspace header, SSE subscription, foreign decision and experiment requests rejected. Actual stream delivered the owner's update without the other user's withdrawal. Scoped snapshots, jobs and audits checked |
| 5 | PASS | Two different public tokens with matching tenant-local IDs. Withdrawal in one did not change the other founder's decision or completed session |
| 6 | PASS | Concurrent signups including a normalized duplicate, parallel workflows with matching IDs, independent majority-backed MongoDB writes in one API instance |
| 7 | PASS | Fresh Node process loaded both accounts, verified both passwords and matched each private decision. Persisted logout verified. Local MongoDB only |
| 8 | PASS | Both seeded identities authenticated, existing workflow suites passed. Fixture signers updated to match the registered workspace directory. No original assertions removed |
| 9 | PASS | Separate judge credential required. Cross-tenant headers, foreign writes and reset rejected |
| 10 | PASS | Invalid registration, role injection, duplicate email, registration and login throttling, per-owner and global caps, HTTP 429 before model I/O and UTC rollover |

## Verification

- Restored the compatible npm lock from `75e051d` after the baseline clean-install check failed on missing platform packages. No new application dependencies. Clean npm ci, TypeScript and production build passed.
- `FOUNDEROPS_LOCAL_TEST_MONGO_PORT=27091 npm test` passed 77/77 including 8 focused checks (one parent and seven subtests). The new suite used a checksum-verified MongoDB 8.0.12 standalone bound to loopback with JSON fallback disabled. Independent reads confirmed persistence. The disposable database was removed and there were zero test databases left. Other suites retained their own fixtures.
- `npm run test:e2e` using system Chromium passed 18/18 across desktop, mobile and reduced motion. Includes the 15 previous scenarios and three account journeys.
- Neither GEMINI_API_KEY nor MONGODB_URI was present. No Atlas or live model result is claimed. The earlier Phase 13 owner run used a predefined identity. Before release repeat the combined workflow for two newly registered owners on a dedicated authorized Atlas database and verify independent restart, quotas and cleanup.

## Storage and release boundaries

The existing Express API checks the signed identity against its owner before workspace access. Public interview URLs are bearer capabilities for one session. The worker, audit chain and snapshot graph retain workspace filtering. Startup uses insert-only initialization and conditional revision backfill. New account and workspace creation share a revision-guarded commit. Conflicts fail closed with 409 and may require retry. Password material stays out of workspace responses and graph snapshots.

The optional founders, revokedSessions and aiUsage fields share the existing app_state primary. MongoDB has a 16 MiB document ceiling. The application guards at 15,500,000 bytes and normally compacts inline history at 8,000,000 bytes. Active accounts and business records still grow within the primary. Monitor BSON size and separate account and tenant storage before larger rollout. Use one application process for now. Rate buckets, SSE delivery and cached reads are process-local. Concurrent database writers use revision checks but cross-instance session invalidation is not distributed.

Legacy principals retain their shared credential for compatibility. Keep them restricted to trusted operators. Email ownership verification, password recovery, team invitations and multiple businesses are outside this implementation. No Google OAuth configuration was available. Billing, credential rotation and public judge access remain pending.
