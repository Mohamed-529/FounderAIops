"""FastAPI application exposing the 7-stage FounderOps AI Signal-to-Decision Engine."""
from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from founderops import __version__
from founderops.config import Settings, get_settings
from founderops.db import MissionRepository, create_repository
from founderops.models import (
    FounderDecisionRequest,
    MissionCreateRequest,
    MissionRun,
)
from founderops.pipeline.orchestrator import MissionOrchestrator


class MissionSummary(BaseModel):
    mission_id: str
    status: str
    founder_input: str
    created_at: str
    updated_at: str
    leads_count: int
    drafts_count: int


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
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", tags=["system"])
    async def health() -> dict:
        return {
            "status": "ok",
            "service": "founderops-ai",
            "version": __version__,
            "storage_backend": repository.backend_name,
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

    @app.delete("/api/v1/missions/{mission_id}", tags=["missions"])
    async def delete_mission(mission_id: str) -> dict:
        deleted = await repository.delete(mission_id)
        if not deleted:
            raise HTTPException(status_code=404, detail=f"Mission '{mission_id}' not found.")
        return {"deleted": True, "mission_id": mission_id}

    return app


app = create_app()
