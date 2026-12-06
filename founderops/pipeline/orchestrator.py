"""End-to-end 2-phase Mission Orchestrator with mandatory Human Decision Checkpoint pause."""
from __future__ import annotations

import time
from typing import Optional

from founderops.config import Settings
from founderops.db import MissionRepository
from founderops.discovery.fetcher import BoundedPageFetcher, PageFetcher
from founderops.discovery.search import LiveSearchService, SearchProvider
from founderops.llm import GeminiStructuredClient, LLMClient
from founderops.models import (
    FounderDecision,
    FounderDecisionRequest,
    MissionCreateRequest,
    MissionRun,
    MissionStatus,
    StageTelemetry,
    TokenUsage,
    utc_now_iso,
)
from founderops.pipeline.audit import build_audit_report
from founderops.pipeline.discovery_agent import run_signal_discovery
from founderops.pipeline.executor import generate_outreach_drafts
from founderops.pipeline.interpreter import interpret_mission
from founderops.pipeline.planner import build_research_plan
from founderops.pipeline.qualifier import qualify_and_build_checkpoint
from founderops.pipeline.verifier import verify_all_domains


def _record_stage(
    mission: MissionRun,
    stage_name: str,
    started_at: str,
    t0: float,
    status: str,
    details: dict,
    token_usage: Optional[TokenUsage] = None,
) -> None:
    latency_ms = int((time.perf_counter() - t0) * 1000)
    mission.telemetry.append(
        StageTelemetry(
            stage_name=stage_name,
            started_at=started_at,
            completed_at=utc_now_iso(),
            latency_ms=latency_ms,
            status=status,
            details=details,
            token_usage=token_usage,
        )
    )


class MissionOrchestrator:
    """Runs Stages 1-5 -> pauses at HUMAN DECISION CHECKPOINT -> resumes Stages 6-7 on founder decision."""

    def __init__(
        self,
        settings: Settings,
        repo: MissionRepository,
        llm: Optional[LLMClient] = None,
        search_provider: Optional[SearchProvider] = None,
        page_fetcher: Optional[PageFetcher] = None,
    ) -> None:
        self._settings = settings
        self._repo = repo
        self._llm = llm or GeminiStructuredClient(settings)
        self._search = search_provider or LiveSearchService(settings)
        self._fetcher = page_fetcher or BoundedPageFetcher(settings)

    async def create_mission(self, request: MissionCreateRequest) -> MissionRun:
        mission = MissionRun(
            founder_input=request.founder_input.strip(),
            max_businesses=min(request.max_businesses, self._settings.max_target_businesses),
            max_page_fetches=min(request.max_page_fetches, self._settings.max_total_page_fetches),
            status=MissionStatus.CREATED,
        )
        return await self._repo.save(mission)

    async def run_to_checkpoint(self, mission_id: str) -> MissionRun:
        mission = await self._repo.get(mission_id)
        if not mission:
            raise KeyError(f"Mission '{mission_id}' not found.")
        if mission.status in {MissionStatus.RUNNING_DISCOVERY, MissionStatus.RUNNING_EXECUTION}:
            raise ValueError(
                f"Mission '{mission_id}' is already running (status={mission.status.value})."
            )

        # Clean prior stage artifacts/telemetry on fresh or retry runs to prevent duplicate inflation
        mission.status = MissionStatus.RUNNING_DISCOVERY
        mission.error_message = None
        mission.telemetry = []
        mission.warnings = []
        mission.outreach_drafts = []
        mission.founder_decision = None
        mission.checkpoint = None
        mission.audit_report = None
        await self._repo.save(mission)

        try:
            # Stage 1: Goal Interpreter
            s1_start, t0 = utc_now_iso(), time.perf_counter()
            spec, s1_usage = await interpret_mission(
                founder_input=mission.founder_input,
                max_businesses=mission.max_businesses,
                llm=self._llm,
            )
            mission.mission_spec = spec
            _record_stage(
                mission,
                "1_goal_interpreter",
                s1_start,
                t0,
                "OK",
                {"target_business_type": spec.target_business_type, "geography": spec.geography},
                s1_usage,
            )

            # Stage 2: Research Planner
            s2_start, t0 = utc_now_iso(), time.perf_counter()
            plan, s2_usage = await build_research_plan(
                spec=spec,
                max_businesses=mission.max_businesses,
                max_total_fetches=mission.max_page_fetches,
                max_pages_per_domain=self._settings.max_pages_per_domain,
                max_search_queries=self._settings.max_search_queries,
                llm=self._llm,
            )
            mission.research_plan = plan
            _record_stage(
                mission,
                "2_research_planner",
                s2_start,
                t0,
                "OK",
                {"query_count": len(plan.search_queries), "max_total_fetches": plan.max_total_fetches},
                s2_usage,
            )

            # Stage 3: Signal Discovery Agent (Search + Classifier + 2-Page Bounded HTML Fetch)
            s3_start, t0 = utc_now_iso(), time.perf_counter()
            real_cands, rejected_cands, pages, pages_by_domain, disc_warnings = await run_signal_discovery(
                plan=plan,
                search_provider=self._search,
                page_fetcher=self._fetcher,
                max_results_per_query=self._settings.max_results_per_query,
                extra_directory_domains=spec.extra_directory_domains,
            )
            mission.search_candidates = real_cands
            mission.rejected_candidates = rejected_cands
            mission.fetched_pages = pages
            mission.warnings.extend(disc_warnings)
            _record_stage(
                mission,
                "3_signal_discovery",
                s3_start,
                t0,
                "OK" if pages else "PARTIAL",
                {
                    "real_business_candidates": len(real_cands),
                    "rejected_non_business_candidates": len(rejected_cands),
                    "pages_fetched": len(pages),
                    "domains_inspected": len(pages_by_domain),
                },
            )

            # Stage 4: Epistemic Evidence Verifier
            s4_start, t0 = utc_now_iso(), time.perf_counter()
            leads, s4_usage, verify_warnings = await verify_all_domains(
                pages_by_domain=pages_by_domain,
                spec=spec,
                candidates=real_cands,
                llm=self._llm,
            )
            mission.warnings.extend(verify_warnings)
            _record_stage(
                mission,
                "4_epistemic_evidence_verifier",
                s4_start,
                t0,
                "OK",
                {
                    "leads_verified": len(leads),
                    "total_verified_observations": sum(len(l.verified_observations) for l in leads),
                    "total_invalid_evidence_flagged": sum(len(l.invalid_evidence) for l in leads),
                },
                s4_usage,
            )

            # Stage 5: Qualification & Trade-Off Synthesizer
            s5_start, t0 = utc_now_iso(), time.perf_counter()
            qualified_leads, checkpoint, s5_usage, qual_warnings = await qualify_and_build_checkpoint(
                leads=leads,
                spec=spec,
                llm=self._llm,
            )
            mission.leads = qualified_leads
            mission.checkpoint = checkpoint
            mission.warnings.extend(qual_warnings)
            _record_stage(
                mission,
                "5_qualification_and_tradeoff",
                s5_start,
                t0,
                "OK",
                {
                    "options_generated": len(checkpoint.options),
                    "recommended_option_id": checkpoint.recommended_option_id,
                },
                s5_usage,
            )

            # SYSTEM PAUSED: HUMAN DECISION CHECKPOINT
            mission.status = MissionStatus.AWAITING_FOUNDER_DECISION
            mission.audit_report = build_audit_report(mission)
            return await self._repo.save(mission)

        except Exception as exc:
            mission.status = MissionStatus.FAILED
            mission.error_message = f"{type(exc).__name__}: {exc}"
            await self._repo.save(mission)
            raise

    async def submit_decision_and_execute(
        self,
        mission_id: str,
        decision_req: FounderDecisionRequest,
    ) -> MissionRun:
        mission = await self._repo.get(mission_id)
        if not mission:
            raise KeyError(f"Mission '{mission_id}' not found.")
        if mission.status not in {MissionStatus.AWAITING_FOUNDER_DECISION, MissionStatus.COMPLETED}:
            raise ValueError(
                f"Mission '{mission_id}' is in status '{mission.status.value}' and cannot accept a checkpoint decision yet."
            )
        if not mission.checkpoint or not mission.mission_spec:
            raise ValueError(f"Mission '{mission_id}' has not completed checkpoint generation.")

        # Validate selected_option_id
        valid_options = {o.option_id for o in mission.checkpoint.options} | {"custom", "monitor_only"}
        if decision_req.selected_option_id not in valid_options:
            raise ValueError(
                f"Invalid selected_option_id '{decision_req.selected_option_id}'. "
                f"Valid choices: {sorted(valid_options)}"
            )
        if decision_req.selected_option_id == "custom" and not (decision_req.custom_strategy_override or "").strip():
            raise ValueError("custom_strategy_override is required when selected_option_id='custom'.")

        decision = FounderDecision(**decision_req.model_dump())
        mission.founder_decision = decision
        mission.status = MissionStatus.RUNNING_EXECUTION
        mission.error_message = None
        # Replace prior Stage 6/7 telemetry on re-decision so latencies & token totals never double-count
        mission.telemetry = [
            t
            for t in mission.telemetry
            if t.stage_name not in {"6_execution_agent", "7_audit_and_telemetry"}
        ]
        mission.warnings = [
            w
            for w in mission.warnings
            if not w.startswith("Stage 6 ") and not w.startswith("Outreach draft for ")
        ]
        await self._repo.save(mission)

        try:
            # Stage 6: Execution Agent (Draft-Only Outreach)
            s6_start, t0 = utc_now_iso(), time.perf_counter()
            drafts, s6_usage, exec_warnings = await generate_outreach_drafts(
                leads=mission.leads,
                spec=mission.mission_spec,
                checkpoint=mission.checkpoint,
                decision=decision,
                llm=self._llm,
            )
            mission.outreach_drafts = drafts
            mission.warnings.extend(exec_warnings)
            _record_stage(
                mission,
                "6_execution_agent",
                s6_start,
                t0,
                "SKIPPED" if decision.selected_option_id == "monitor_only" else "OK",
                {
                    "selected_option_id": decision.selected_option_id,
                    "drafts_generated": len(drafts),
                },
                s6_usage,
            )

            # Stage 7: Audit & Telemetry Logger
            s7_start, t0 = utc_now_iso(), time.perf_counter()
            audit = build_audit_report(mission)
            mission.audit_report = audit
            _record_stage(
                mission,
                "7_audit_and_telemetry",
                s7_start,
                t0,
                "OK",
                audit.accuracy_contract.model_dump(),
            )
            # Recompute final audit totals including Stage 7 latency
            mission.audit_report = build_audit_report(mission)
            mission.status = MissionStatus.COMPLETED
            return await self._repo.save(mission)

        except Exception as exc:
            mission.status = MissionStatus.FAILED
            mission.error_message = f"{type(exc).__name__}: {exc}"
            await self._repo.save(mission)
            raise
