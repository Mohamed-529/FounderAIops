"""FastAPI application exposing the 7-stage FounderOps AI Signal-to-Decision Engine."""
from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from pydantic import BaseModel, Field

from founderops import __version__
from founderops.config import Settings, get_settings
from founderops.db import MissionRepository, create_repository
from founderops.discovery.fetcher import BoundedPageFetcher
from founderops.discovery.html_signals import merge_technical_signals
from founderops.discovery.search import LiveSearchService
from founderops.models import (
    FounderDecisionRequest,
    LeadEvaluation,
    MissionCreateRequest,
    MissionRun,
)
from founderops.pipeline.exporter import render_mission_markdown
from founderops.pipeline.orchestrator import MissionOrchestrator
from founderops.pipeline.qualifier import qualify_lead_deterministic, summarize_run_patterns
from founderops.pipeline.verifier import build_deterministic_html_observations


class MissionSummary(BaseModel):
    mission_id: str
    status: str
    founder_input: str
    created_at: str
    updated_at: str
    leads_count: int
    drafts_count: int


class LiveProbeRequest(BaseModel):
    queries: list[str] = Field(..., min_length=1, max_length=6)
    max_businesses: int = Field(default=5, ge=1, le=8)
    max_total_fetches: int = Field(default=10, ge=2, le=15)
    max_pages_per_domain: int = Field(default=2, ge=1, le=3)


def create_app(
    settings: Optional[Settings] = None,
    repo: Optional[MissionRepository] = None,
    orchestrator: Optional[MissionOrchestrator] = None,
) -> FastAPI:
    cfg = settings or get_settings()
    repository = repo or create_repository(cfg)
    engine = orchestrator or MissionOrchestrator(settings=cfg, repo=repository)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        yield
        await repository.close()

    app = FastAPI(
        title="FounderOps AI — Signal-to-Decision Engine",
        version=__version__,
        description=(
            "Phase 1 backend: deterministic HTML signal extraction, strict real-business separation, "
            "code-verified provenance, honest adversarial qualification, human decision checkpoint, "
            "and draft-only evidence-anchored outreach."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origins_list,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", tags=["system"])
    async def health() -> dict:
        storage_status = "connected"
        try:
            ok = await repository.ping()
            if not ok:
                storage_status = "degraded"
        except Exception:
            storage_status = "degraded"

        return {
            "status": "ok" if storage_status == "connected" else "degraded",
            "service": "founderops-ai",
            "version": __version__,
            "storage_backend": repository.backend_name,
            "storage_status": storage_status,
            "providers": {
                "gemini_configured": bool(cfg.gemini_api_key.strip()),
                "tavily_configured": bool(cfg.tavily_api_key.strip()),
                "mongodb_configured": bool(cfg.mongodb_uri.strip()),
            },
            "budget": {
                "max_target_businesses": cfg.max_target_businesses,
                "max_total_page_fetches": cfg.max_total_page_fetches,
                "max_pages_per_domain": cfg.max_pages_per_domain,
            },
        }

    @app.post("/api/v1/missions", response_model=MissionRun, status_code=201, tags=["missions"])
    async def create_mission(payload: MissionCreateRequest) -> MissionRun:
        return await engine.create_mission(payload)

    @app.get("/api/v1/missions", response_model=list[MissionSummary], tags=["missions"])
    async def list_missions(limit: int = 25) -> list[MissionSummary]:
        missions = await repository.list_all(limit=max(1, min(limit, 100)))
        return [
            MissionSummary(
                mission_id=m.mission_id,
                status=m.status.value,
                founder_input=m.founder_input,
                created_at=m.created_at,
                updated_at=m.updated_at,
                leads_count=len(m.leads),
                drafts_count=len(m.outreach_drafts),
            )
            for m in missions
        ]

    @app.get("/api/v1/missions/{mission_id}", response_model=MissionRun, tags=["missions"])
    async def get_mission(mission_id: str) -> MissionRun:
        mission = await repository.get(mission_id)
        if not mission:
            raise HTTPException(status_code=404, detail=f"Mission '{mission_id}' not found.")
        return mission

    @app.post("/api/v1/missions/{mission_id}/run", response_model=MissionRun, tags=["pipeline"])
    async def run_mission_to_checkpoint(mission_id: str) -> MissionRun:
        """Run Stages 1-5 and pause at the mandatory Human Decision Checkpoint."""
        try:
            return await engine.run_to_checkpoint(mission_id)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc))
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc))
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc))
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"{type(exc).__name__}: {exc}")

    @app.get("/api/v1/missions/{mission_id}/checkpoint", tags=["pipeline"])
    async def get_checkpoint(mission_id: str) -> dict:
        """Return the Human Decision Checkpoint: leads, deterministic signals, invalid_evidence & trade-offs."""
        mission = await repository.get(mission_id)
        if not mission:
            raise HTTPException(status_code=404, detail=f"Mission '{mission_id}' not found.")
        if not mission.checkpoint:
            raise HTTPException(
                status_code=409,
                detail=f"Mission '{mission_id}' has not reached the checkpoint yet (status={mission.status.value}).",
            )
        return {
            "mission_id": mission.mission_id,
            "status": mission.status.value,
            "mission_spec": mission.mission_spec,
            "checkpoint": mission.checkpoint,
            "leads": mission.leads,
            "rejected_non_business_candidates": mission.rejected_candidates,
            "warnings": mission.warnings,
        }

    @app.post("/api/v1/missions/{mission_id}/decision", response_model=MissionRun, tags=["pipeline"])
    async def submit_founder_decision(
        mission_id: str,
        payload: FounderDecisionRequest,
    ) -> MissionRun:
        """Submit founder decision at checkpoint to execute Stage 6 (draft-only outreach) & Stage 7 (audit)."""
        try:
            return await engine.submit_decision_and_execute(mission_id, payload)
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        except RuntimeError as exc:
            raise HTTPException(status_code=503, detail=str(exc))
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"{type(exc).__name__}: {exc}")

    @app.get("/api/v1/missions/{mission_id}/audit", tags=["audit"])
    async def get_mission_audit(mission_id: str) -> dict:
        """Return Stage 7 Audit Report, measured token usage, latencies, and 5-point Accuracy Contract checks."""
        mission = await repository.get(mission_id)
        if not mission:
            raise HTTPException(status_code=404, detail=f"Mission '{mission_id}' not found.")
        return {
            "mission_id": mission.mission_id,
            "status": mission.status.value,
            "audit_report": mission.audit_report,
            "telemetry": mission.telemetry,
            "warnings": mission.warnings,
        }

    @app.get("/api/v1/missions/{mission_id}/export/markdown", tags=["export"])
    async def export_mission_markdown(mission_id: str) -> PlainTextResponse:
        """Download a founder-ready Markdown Decision Brief with full provenance and outreach drafts."""
        mission = await repository.get(mission_id)
        if not mission:
            raise HTTPException(status_code=404, detail=f"Mission '{mission_id}' not found.")
        md = render_mission_markdown(mission)
        return PlainTextResponse(
            content=md,
            media_type="text/markdown; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="founderops-brief-{mission.mission_id}.md"'
            },
        )

    @app.get("/api/v1/missions/{mission_id}/export/json", tags=["export"])
    async def export_mission_json(mission_id: str) -> JSONResponse:
        """Download the complete machine-readable provenance JSON for a mission run."""
        mission = await repository.get(mission_id)
        if not mission:
            raise HTTPException(status_code=404, detail=f"Mission '{mission_id}' not found.")
        return JSONResponse(
            content=mission.model_dump(mode="json"),
            headers={
                "Content-Disposition": f'attachment; filename="founderops-provenance-{mission.mission_id}.json"'
            },
        )

    @app.delete("/api/v1/missions/{mission_id}", tags=["missions"])
    async def delete_mission(mission_id: str) -> dict:
        deleted = await repository.delete(mission_id)
        if not deleted:
            raise HTTPException(status_code=404, detail=f"Mission '{mission_id}' not found.")
        return {"deleted": True, "mission_id": mission_id}

    @app.post("/api/v1/discovery/probe", tags=["discovery"])
    async def run_deterministic_live_probe(payload: LiveProbeRequest) -> dict:
        """Pure deterministic live HTML discovery (no LLM required; zero mock data)."""
        queries = [q.strip() for q in payload.queries if q.strip()][: cfg.max_search_queries]
        if not queries:
            raise HTTPException(status_code=400, detail="Provide at least one non-empty search query.")

        search_svc = LiveSearchService(cfg)
        fetcher = BoundedPageFetcher(cfg)

        real_cands, rejected_cands, s_warns = await search_svc.search_queries(
            queries=queries,
            max_results_per_query=cfg.max_results_per_query,
        )
        pages, f_warns = await fetcher.fetch_domain_pages(
            candidates=real_cands,
            max_businesses=max(1, min(payload.max_businesses, cfg.max_target_businesses)),
            max_total_fetches=max(2, min(payload.max_total_fetches, cfg.max_total_page_fetches)),
            max_pages_per_domain=max(1, min(payload.max_pages_per_domain, 3)),
        )

        by_domain: dict[str, list] = {}
        for p in pages:
            by_domain.setdefault(p.domain, []).append(p)

        leads: list[LeadEvaluation] = []
        for domain, domain_pages in by_domain.items():
            primary = domain_pages[0]
            name = (primary.title.split("|")[0].split("-")[0].strip() if primary.title else "") or domain
            merged = merge_technical_signals([p.technical_signals for p in domain_pages])
            obs = build_deterministic_html_observations(domain_pages)
            lead = LeadEvaluation(
                business_name=name,
                domain=domain,
                primary_url=primary.final_url,
                pages_inspected=[p.final_url for p in domain_pages],
                technical_signals=merged,
                verified_observations=obs,
            )
            leads.append(qualify_lead_deterministic(lead))

        patterns = summarize_run_patterns(leads)
        return {
            "mode": "deterministic_live_probe",
            "queries": queries,
            "real_candidates_count": len(real_cands),
            "rejected_non_business_candidates": rejected_cands,
            "pages_fetched": len(pages),
            "observed_patterns": patterns,
            "leads": leads,
            "warnings": s_warns + f_warns,
        }

    return app


app = create_app()
