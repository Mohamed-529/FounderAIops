# FounderOps AI — Signal-to-Decision Engine (Phase 1 + Phase 2)

**Precision Over Scale:** Small-scale (1 founder mission, 5–8 real businesses per run), 100% production-grade accuracy with zero toy-prototype shortcuts.

## Architecture

### Phase 1: FastAPI + MongoDB 7-Stage Engine (`founderops/`)
1. **Goal Interpreter** (`founderops/pipeline/interpreter.py`) — Converts founder input into a structured `MissionSpec` JSON.
2. **Research Planner** (`founderops/pipeline/planner.py`) — Generates high-precision search queries and bounded fetch plan.
3. **Signal Discovery Agent** (`founderops/pipeline/discovery_agent.py` + `founderops/discovery/`)
   - Strict separation of real business websites vs. directories/aggregators (`Practo`, `Justdial`, `Sulekha`, `Lybrate`, `MyUpchar`, social profiles, and listicles).
   - **Deterministic HTML Signal Extraction** *before* `soup.get_text()`: inspects raw HTML attributes for WhatsApp links/widgets (`wa.me/`, `api.whatsapp.com`, widget scripts), booking iframes/engines (`calendly`, `practo`, `ekacare`, `/book-appointment` forms), `tel:` phone-only links, high-signal internal subpages, and JS-shell detection.
   - **Bounded Same-Domain 2-Page Inspection**: homepage + up to 1–2 high-signal subpages (`/appointment`, `/book`, `/careers`, `/contact`) within a hard global fetch cap (12–15 pages).
4. **Epistemic Evidence Verifier** (`founderops/pipeline/verifier.py`) — Combines Python HTML observations with constrained Gemini extraction, validating every LLM quote verbatim against fetched page text and trapping failed claims in `invalid_evidence`.
5. **Qualification & Trade-Off Synthesizer** (`founderops/pipeline/qualifier.py`) — Honest adversarial qualification (`QUALIFIED` vs. factual `DISQUALIFIED` vs. `INSUFFICIENT_EVIDENCE`) + counterfactual Strategic Checkpoint grounded in patterns observed in *that exact run*.
   - **SYSTEM PAUSED: HUMAN DECISION CHECKPOINT** (`AWAITING_FOUNDER_DECISION`)
6. **Execution Agent** (`founderops/pipeline/executor.py`) — Runs only after the founder submits a checkpoint decision; generates draft-only, evidence-anchored outreach grounded strictly in verified facts + chosen/custom strategy.
7. **Audit & Telemetry Logger** (`founderops/pipeline/audit.py`) — Records latencies, measured Gemini token usage, provenance counts, and verifies the 5-point Output Accuracy Contract.

### Phase 2: Founder Decision Workbench (`frontend/`)
- React + Vite + TypeScript + Tailwind CSS UI (`frontend/src/`)
- Live 7-stage pipeline stepper, Mission Launcher & saved history, Evidence-First Lead Cards (with deterministic HTML signals, clickable code-verified observations, and trapped `invalid_evidence`), Interactive Human Decision Checkpoint (counterfactual options, custom strategy override, lead include/exclude checkboxes), Draft-Only Outreach cards with copy-to-clipboard, Stage 7 Accuracy Contract scorecard, and a **Live HTML Signal Probe** tab (`/api/v1/discovery/probe`, works with zero LLM key).

## Quickstart (Windows PowerShell)

### 1. Backend (FastAPI)
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env locally to add GEMINI_API_KEY (and optional TAVILY_API_KEY, MONGODB_URI)
uvicorn main:app --reload
```
- Swagger UI: `http://127.0.0.1:8000/docs`
- Health check: `GET http://127.0.0.1:8000/health`

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
- Open `http://localhost:5173` (proxies `/api` and `/health` automatically to `http://127.0.0.1:8000`).

## Deployment (Free Tier)
- **Backend (Render):** Use [`render.yaml`](render.yaml) — set `GEMINI_API_KEY`, optional `TAVILY_API_KEY`, and `MONGODB_URI` in Render Environment Variables.
- **Frontend (Vercel):** Import `frontend/` root directory (includes [`frontend/vercel.json`](frontend/vercel.json)) and set `VITE_API_BASE_URL` to your deployed Render backend URL.

## Verification
```powershell
# Backend tests
.\.venv\Scripts\pytest.exe -v

# Frontend TypeScript + production bundle check
cd frontend && npm run build
```
