# Antigravity — Controlled Phase 0 Execution

You are working ONLY on Phase 0 feasibility validation for FounderOps AI. Do not build the application or change the locked product thesis.

## Locked thesis
FounderOps AI — Signal-to-Decision Engine, validated through External Market & Customer Opportunity Discovery.

## Workspace safety gates — complete before execution
1. Confirm the actual workspace path and list files. Do not assume a workspace path.
2. Confirm `feasibility_experiment.py` exists and inspect the entire script before running it.
3. Inspect the README, `.env.example`, `.gitignore`, and dependency/import requirements. Never read, display, copy, log, or commit `.env` contents or API keys.
4. Confirm `.env` is excluded by `.gitignore`; check that no secret is staged or tracked. Do not run destructive Git commands.
5. Review the script for network destinations, API calls, prompt contents, data handling, unbounded loops, retries, timeouts, file writes and any unexpected actions. Explain any concern and pause for approval if a risky/unexpected action is found.
6. Use an isolated `.venv`. Do not install packages globally. Verify dependency/library compatibility before installing. Do not alter unrelated project files.
7. Establish a bounded research budget before running: maximum 12 search queries, maximum 8 fetched pages, per-request timeout 15 seconds, page text cap 12,000 characters, and at most 2 model retries per structured-output stage. If the script cannot enforce these limits, implement the smallest safe change and explain it before execution.
8. Do not expose API keys or sensitive environment values in logs, output, report, screenshots or this audit.

## Experiment requirements
- Use live web search and real page fetching, not fabricated/mock records.
- Preserve source URL, retrieval timestamp, evidence excerpt, and publication date only when available.
- Separate observed facts, inferences, potential opportunities and unknowns.
- Evidence excerpt validation must check against retrieved page content; disclose validation limitations.
- Include an adversarial skeptical evaluation that searches for contradictory evidence and disqualification grounds. Lack of evidence is not itself disqualification.
- Include a counterfactual positioning comparison, clearly label alternatives as hypotheses where evidence is insufficient, and provide a genuine founder checkpoint if the script supports it.
- Use only evidence-supported claims in the downstream draft. Do not send messages.
- Track actual usage/cost only if the provider exposes it. Never estimate or fabricate metrics and label them as measured if they are not.
- Handle failures explicitly. Do not claim success when a stage fails or falls back.

## Execution and report
1. Before running, report the script review, changes needed, dependencies and budget. If changes are required, make minimal changes and explain each file.
2. Run the experiment only after safety checks pass.
3. Save the machine-readable report as `founderops_feasibility_report.json` and an engineering audit as `PHASE0_AUDIT.md`. Ensure neither contains secrets.
4. Verify the report file exists, parse it, and inspect its schema and sample claims/source links. Do not fabricate successful validation.
5. Report: actual command, exit status, search/fetch/model stages succeeded or failed, source/evidence quality limitations, adversarial findings, checkpoint result, measured API usage if available, files modified, and next recommended action.
6. Stop after Phase 0. Do not scaffold the full backend/frontend/database or start Phase 1.

If workspace tools, credentials or APIs are unavailable, stop and describe the exact blocker without pretending the experiment ran.
