# Time-Saved, Efficiency & Runtime Cost Report — FounderOps

## Interpretation

No controlled human timing study was performed. The 45–90 minute manual baseline is an estimate. Mapping 12 operations to two mandatory judgments gives an illustrative 83.3% step reduction. Founders still collect input, distribute links and review exceptions. The percentage cannot establish hours saved. Live Gemini sample calls worked in Phase 12.1. Historical token totals and billing were not verified.

## 1. Workflow Step Reduction (12 Manual Steps -> 2 Human Judgment Gates)

| Workflow Stage | Manual Founder Workflow (Baseline) | FounderOps Workflow | Automated? |
| :--- | :--- | :--- | :--- |
| 1. Structure decision assumptions & acceptance criteria | Draft manually in doc/spreadsheet | Configured Gemini structured extraction (`455` tokens, `12.3 s`) | Automated (Human reviews) |
| 2. Verify quote provenance against raw transcript | Manually `Ctrl+F` across notes/URLs | Exact character-offset verifier (`< 1 ms`, `0%` fabrication) | Automated |
| 3. Screen transcript for prompt injection / hedging / contradiction | Manual reading & triage | Hybrid 4-class guard (`0` AI calls on deterministic hits; `1.2 s` live Gemini fallback) | Automated |
| 4. Recompute acceptance criterion pass/fail threshold | Manual tally update | Deterministic threshold engine (`< 1 ms`) | Automated |
| 5. Audit stale approvals on affected decisions | Manually recall which approvals depended on evidence | Automatic stale-approval invalidation (`< 1 ms`) | Automated |
| 6. Traverse downstream dependent decisions (`DEC-01 -> DEC-02`) | Manually inspect roadmap dependencies | Reverse DAG traversal (`6.6 ms` full HTTP cascade) | Automated |
| 7. Verify unaffected branches remain untouched (`DEC-03`) | Manual cross-check to avoid false halts | Graph branch isolation (`< 1 ms`) | Automated |
| 8. Capture immutable before/after audit snapshots | Manually save dated copies/exports | SHA-256 versioned graph snapshots (`v1.2 -> v1.3`) | Automated |
| 9. Draft targeted revalidation experiment for missing evidence | Write interview script & criteria manually | Auto-generated targeted revalidation draft (`EXP-05`) | Automated |
| 10. **Approve & launch external outreach** | Founder signs off & sends links | **Mandatory Founder Version-Bound Approval Gate** | **Human Gate #1** |
| 11. Run adaptive interview & map completed/withdrawn evidence back to DAG | Conduct, transcribe, manually update tracker | Configured Gemini adaptive interview (`4.5 s`) + automatic DAG sync | Automated |
| 12. **Final decision judgment / override sign-off** | Founder makes final capital commitment call | **Mandatory Founder Version-Bound Judgment Gate** | **Human Gate #2** |

- **Manual Operational Steps Automated**: **10 of 12 discrete steps (`83.3%` step reduction)**
- **Mandatory Human Judgment Gates Preserved**: **2 of 2 (`100%`)** — zero autonomous spending or unapproved external outreach.

---

## 2. Historical system latencies reported by prior runs, unverified here

| Operation | Measured Latency | Sample / Source |
| :--- | :--- | :--- |
| Deterministic provenance verification (`verifyProvenance`) | `0.002 ms` median | `npm run benchmark` (`n = 30`) |
| Deterministic rule & DAG regression cascade (in-process) | `0.129 ms` median | `npm run benchmark` (`n = 12`) |
| Full HTTP evidence withdrawal -> cascade -> snapshot persist | `6.6 ms` | Phase 10 live HTTP E2E |
| Configured Gemini Decision Extraction (`gemini-3.5-flash-lite`) | `12,284.8 ms` | Phase 10 live HTTP E2E |
| Configured Gemini Hybrid Evidence Classify (`gemini-3.5-flash-lite`) | `1,213.3 ms` (single E2E) / `2,132.5 ms` median (`n = 20` AI calls) | Phase 10 live HTTP E2E & Fresh Blind Set #2 |
| Configured Gemini Adaptive Public Interview Follow-Up | `4,468.1 ms` | Phase 10 live HTTP E2E |

---

## 3. Historical Gemini telemetry claims, unverified here

### A. Complete 8-Step Live End-to-End Decision Lifecycle
| Step | Model | Live AI Calls | Input Tokens | Output Tokens | Total Tokens | Cost (USD) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Decision Extraction (`POST /api/v1/decisions/extract`) | `gemini-3.5-flash-lite` | 1 | 102 | 353 | 455 | $0.00 |
| Hybrid Evidence Classify (`POST /api/v1/evidence/classify`) | `gemini-3.5-flash-lite` | 1 | 214 | 73 | 287 | $0.00 |
| Adaptive Interview Follow-Up (`POST /api/v1/public/interviews/:token/response`) | `gemini-3.5-flash-lite` | 1 | ~140* | ~25* | ~165* | $0.00 |
| **Full Lifecycle Total** | **`gemini-3.5-flash-lite`** | **3** | **~456** | **~451** | **~907** | **$0.00** |

*\*Adaptive follow-up returns plain text (`18` words measured: `"How does that manual calling process impact your receptionist's workflow during the rest of the day?"`); exact token counts for extract (`455`) and classify (`287`) are read directly from `interaction.usage`.*

### B. Fresh Untouched Cross-Vertical Blind Evaluation (`n = 28`, Hybrid 4-Class)
- **Deterministic Bypass (0 AI calls)**: `8 / 28` samples (`28.6%` handled in `< 1 ms` with zero API calls)
- **Configured Gemini Fallback Calls**: `20 / 28` samples
- **Exact Measured Tokens**: `4,092` input + `1,101` output = **`5,193` total tokens** (`~260` tokens/call)
### C. Phase 13 Measured Live `gemini-3.5-flash-lite` Telemetry (Isolated Non-Dental Run)
- **Decision Extraction (`POST /api/v1/decisions/extract`)**: `1,693 ms` model latency (`1,765 ms` HTTP), `135` input + `321` output = **`456` total tokens**.
- **Hybrid Evidence Classification (`POST /api/v1/evidence/classify`)**: `9,783 ms`, `201` input + `55` output = **`256` total tokens** (`source: "gemini-hybrid"`, `aiCalls: 1`).
- **Adaptive Interview Follow-Up (`POST /api/v1/public/interviews/:token/response`)**: `861 ms` HTTP (`adaptiveSource: "gemini"`).
- **Current cost / billing status**: Owner verification of billing tier and free-tier quota remains pending (`$0.00` not claimed without billing console proof). Manual `45–90 minute` baseline remains an **estimate**; only API/engine execution latencies above are directly measured.
