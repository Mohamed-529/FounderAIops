# FounderOps AI — Signal-to-Decision Engine (Phase 1)

**Precision Over Scale:** Small-scale (1 founder mission, 5–8 real businesses per run), 100% production-grade accuracy with zero toy-prototype shortcuts.

## 7-Stage Signal-to-Decision Pipeline

1. **Goal Interpreter** (`founderops/pipeline/interpreter.py`) — Converts founder input into a structured `MissionSpec` JSON.
2. **Research Planner** (`founderops/pipeline/planner.py`) — Generates high-precision search queries and bounded fetch plan.
3. **Signal Discovery Agent** (`founderops/pipeline/discovery_agent.py` + `founderops/discovery/`)
   - Strict separation of real business websites vs. directories/aggregators (`Practo`, `Justdial`, `Sulekha`, `Lybrate`, social profiles, and listicles).
   - **Deterministic HTML Signal Extraction** *before* `soup.get_text()`: inspects raw HTML attributes for WhatsApp links/widgets (`wa.me/`, `api.whatsapp.com`, chat scripts), booking iframes/engines (`calendly`, `practo`, `ekacare`, `/book-appointment` forms), `tel:` phone-only links, and high-signal internal subpages.
   - **Bounded Same-Domain 2-Page Inspection**: homepage + up to 1–2 high-signal subpages (`/appointment`, `/book`, `/careers`, `/contact`) within a hard global fetch cap (12–15 pages).
4. **Epistemic Evidence Verifier** (`founderops/pipeline/verifier.py`) — Combines Python HTML observations with constrained Gemini extraction, validating every LLM quote verbatim against fetched page text and trapping failed claims in `invalid_evidence`.
5. **Qualification & Trade-Off Synthesizer** (`founderops/pipeline/qualifier.py`) — Honest adversarial qualification (`QUALIFIED` vs. factual `DISQUALIFIED` vs. `INSUFFICIENT_EVIDENCE` — missing data never causes false disqualification) + counterfactual Strategic Checkpoint grounded in patterns observed in *that exact run*.
   - **SYSTEM PAUSED: HUMAN DECISION CHECKPOINT** (`AWAITING_FOUNDER_DECISION`)
6. **Execution Agent** (`founderops/pipeline/executor.py`) — Runs only after the founder submits a checkpoint decision; generates draft-only, evidence-anchored outreach grounded strictly in verified facts + chosen/custom strategy.
7. **Audit & Telemetry Logger** (`founderops/pipeline/audit.py`) — Records latencies, measured Gemini token usage, provenance counts, and verifies the 5-point Output Accuracy Contract.

## Quickstart (Windows PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env locally to add GEMINI_API_KEY (and optional TAVILY_API_KEY, MONGODB_URI)
uvicorn main:app --reload
```

- Interactive Swagger UI: `http://127.0.0.1:8000/docs`
- Health check: `GET http://127.0.0.1:8000/health`

### Storage Backend
- Set `MONGODB_URI` in `.env` to persist missions in **MongoDB Atlas** via official async `pymongo` (`AsyncMongoClient`).
- Leave `MONGODB_URI` blank during local development to use the built-in local JSON store (`./data/missions.json`, gitignored).

## API Workflow

1. `POST /api/v1/missions` — Create mission (`CREATED`)
2. `POST /api/v1/missions/{mission_id}/run` — Execute Stages 1–5 and pause at `AWAITING_FOUNDER_DECISION`
3. `GET /api/v1/missions/{mission_id}/checkpoint` — Review verified facts, deterministic HTML signals, `invalid_evidence`, disqualifications, unknowns, and counterfactual strategy options
4. `POST /api/v1/missions/{mission_id}/decision` — Submit strategy choice / custom override / lead edits to run Stages 6–7 (`COMPLETED`)
5. `GET /api/v1/missions/{mission_id}/audit` — Inspect full provenance, measured token usage, latencies, and 5-point Accuracy Contract checks

## Run Tests

```powershell
.\.venv\Scripts\pytest.exe -v
```
