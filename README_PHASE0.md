# FounderOps AI — Phase 0 Live Feasibility Experiment

## Locked thesis
FounderOps AI — Signal-to-Decision Engine. Phase 0 validates the focused wedge: External Market & Customer Opportunity Discovery.

## Files
- `feasibility_experiment.py`: experiment script. Review before execution.
- `.env.example`: safe environment template; contains no credentials.
- `.gitignore`: excludes secrets, virtual environments, caches and generated report.
- `PHASE0_EXECUTION_PROMPT.md`: controlled prompt for Antigravity.

## Setup (Windows PowerShell)
1. Copy this folder into your intended workspace, e.g. `C:\Users\ADMIN\Downloads\Hetic hacakthon`.
2. In the workspace, copy `.env.example` to `.env` and enter your Gemini key locally. Never share `.env` or screenshots that reveal the key.
3. Create and activate an isolated environment:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```
4. Install only dependencies the script requires, after inspecting its imports and current provider/library compatibility.
5. Run the experiment only after the agent reviews the script, confirms the workspace and explains the intended API/network usage.

## Expected output
The experiment may produce `founderops_feasibility_report.json`. Treat the report as untrusted until its source URLs, quotations, claims, timestamps, and actual execution are independently reviewed.

## Safety and scope
- Phase 0 only: no full app, no database, no frontend, no outreach sending, no payments.
- Do not commit `.env` or expose secrets in terminal output.
- No fabricated data or simulated success.
- Use bounded searches, fetches, timeouts and retries.
- Stop if script behavior, API usage, or credentials are unclear.
