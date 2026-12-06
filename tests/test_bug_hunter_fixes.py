"""Regression tests for all 6 Bug Hunter confirmed findings (BUG-01, BUG-02, BUG-03, BUG-05, BUG-08)."""
from __future__ import annotations

import asyncio
from pathlib import Path
import shutil

import pytest
from pydantic import ValidationError

from founderops.api.app import LiveProbeRequest
from founderops.config import Settings
from founderops.db import LocalJsonMissionRepository
from founderops.discovery.classifier import classify_candidate, is_private_or_internal_host
from founderops.discovery.fetcher import _resolve_and_check_public_sync
from founderops.discovery.html_signals import extract_technical_signals
from founderops.discovery.search import _simplify_query
from founderops.models import (
    DomainClassification,
    FetchedPage,
    FounderDecisionRequest,
    MissionCreateRequest,
    MissionSpec,
    MissionStatus,
    OfferCategory,
    ResearchPlan,
    SearchCandidate,
    StrategicCheckpoint,
    TokenUsage,
    TradeOffOption,
)
from founderops.pipeline.orchestrator import MissionOrchestrator


def test_bug01_mission_create_rejects_whitespace_and_oversized_inputs():
    with pytest.raises(ValidationError):
        MissionCreateRequest(founder_input="               ")

    with pytest.raises(ValidationError):
        MissionCreateRequest(founder_input="   hi   ")

    with pytest.raises(ValidationError):
        MissionCreateRequest(founder_input="A" * 2001)

    valid = MissionCreateRequest(founder_input="   Sell solar panels to factories in Pune.   ")
    assert valid.founder_input == "Sell solar panels to factories in Pune."


def test_bug02_ssrf_blocks_loopback_private_link_local_and_metadata_hosts():
    ssrf_urls = [
        "http://127.0.0.1:8000/health",
        "http://localhost:8000/api/v1/missions",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/admin",
        "http://192.168.1.1/",
        "http://[::1]:8000/",
        "http://metadata.google.internal/computeMetadata/v1/",
        "http://redis:6379/",
    ]
    for url in ssrf_urls:
        cls, reason = classify_candidate(url)
        assert cls != DomainClassification.REAL_BUSINESS, f"SSRF URL leaked: {url} ({reason})"
        safe, _ = _resolve_and_check_public_sync(url)
        assert not safe, f"Fetcher SSRF guard allowed: {url}"

    assert is_private_or_internal_host("127.0.0.1") is True
    assert is_private_or_internal_host("localhost") is True
    assert is_private_or_internal_host("velmachines.com") is False


def test_bug05_live_probe_request_rejects_out_of_bounds_values():
    with pytest.raises(ValidationError):
        LiveProbeRequest(queries=[])

    with pytest.raises(ValidationError):
        LiveProbeRequest(queries=["dental chennai"], max_businesses=-5)

    with pytest.raises(ValidationError):
        LiveProbeRequest(queries=["dental chennai"], max_total_fetches=1)

    with pytest.raises(ValidationError):
        LiveProbeRequest(queries=["dental chennai"], max_pages_per_domain=9)

    ok = LiveProbeRequest(queries=["CNC machinery Coimbatore"], max_businesses=2, max_total_fetches=4)
    assert ok.max_businesses == 2


def test_bug08_search_simplify_query_drops_overconstrained_fillers():
    assert (
        _simplify_query("CNC machinery manufacturers Coimbatore official website enquiry")
        == "CNC machinery manufacturers Coimbatore"
    )
    assert _simplify_query("site:justdial.com dental clinic chennai") == ""
    assert _simplify_query("dental chennai") == ""


def test_bug03_redecision_replaces_stage_6_7_telemetry_and_blocks_concurrent_run():
    tmp_dir = Path(".pytest_tmp") / "bug03_redecision"
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir, ignore_errors=True)
    tmp_dir.mkdir(parents=True, exist_ok=True)

    async def _run():
        repo = LocalJsonMissionRepository(tmp_dir / "store.json")
        cfg = Settings(mongodb_uri="", gemini_api_key="test-key")

        class StubLLM:
            async def generate_structured(self, prompt, schema, temperature=0.1):
                if schema is MissionSpec:
                    return (
                        MissionSpec(
                            product_offer="WhatsApp booking SaaS",
                            offer_category=OfferCategory.BOOKING_AUTOMATION,
                            target_business_type="dental clinic",
                            geography="Chennai",
                        ),
                        TokenUsage(prompt_tokens=100, candidates_tokens=50, total_tokens=150, measured=True),
                    )
                if schema is ResearchPlan:
                    return (
                        ResearchPlan(search_queries=["dental clinic chennai"]),
                        TokenUsage(prompt_tokens=80, candidates_tokens=40, total_tokens=120, measured=True),
                    )
                if schema is StrategicCheckpoint:
                    return (
                        StrategicCheckpoint(
                            summary="Summary",
                            observed_run_patterns=["1/1 phone-only"],
                            strategic_tensions=["Focus vs reach"],
                            options=[
                                TradeOffOption(option_id="opt_1", label="A", positioning_angle="Angle A", target_segment="P1"),
                                TradeOffOption(option_id="opt_2", label="B", positioning_angle="Angle B", target_segment="All"),
                            ],
                            recommended_option_id="opt_1",
                        ),
                        TokenUsage(prompt_tokens=90, candidates_tokens=60, total_tokens=150, measured=True),
                    )
                if hasattr(schema, "model_fields") and "subject" in schema.model_fields:
                    return (
                        schema(
                            subject="Quick booking question",
                            body="Saw your phone line tel:+914412345678 on your website.",
                            cited_urls=["https://exampleclinic.in/"],
                            cited_facts=["Phone link tel:+914412345678"],
                        ),
                        TokenUsage(prompt_tokens=200, candidates_tokens=80, total_tokens=280, measured=True),
                    )
                return (
                    schema(business_name="Example Dental", observations=[]),
                    TokenUsage(prompt_tokens=100, candidates_tokens=30, total_tokens=130, measured=True),
                )

        class StubSearch:
            async def search_queries(self, queries, max_results_per_query=8, extra_directory_domains=None):
                return (
                    [
                        SearchCandidate(
                            title="Example Dental Chennai",
                            url="https://exampleclinic.in/",
                            normalized_url="https://exampleclinic.in/",
                            domain="exampleclinic.in",
                        )
                    ],
                    [],
                    [],
                )

        class StubFetcher:
            async def fetch_domain_pages(self, candidates, **kwargs):
                html = '<html><head><title>Example Dental</title></head><body><h1>Example Dental Chennai</h1><a href="tel:+914412345678">Call</a></body></html>'
                sig = extract_technical_signals(html, "https://exampleclinic.in/")
                return (
                    [
                        FetchedPage(
                            url="https://exampleclinic.in/",
                            final_url="https://exampleclinic.in/",
                            domain="exampleclinic.in",
                            title="Example Dental",
                            text="Example Dental Chennai Call +914412345678",
                            content_hash="abc123",
                            technical_signals=sig,
                        )
                    ],
                    [],
                )

        orch = MissionOrchestrator(
            cfg, repo, llm=StubLLM(), search_provider=StubSearch(), page_fetcher=StubFetcher()
        )
        m = await orch.create_mission(
            MissionCreateRequest(founder_input="Sell WhatsApp booking SaaS to dental clinics in Chennai")
        )
        m = await orch.run_to_checkpoint(m.mission_id)
        await orch.submit_decision_and_execute(
            m.mission_id, FounderDecisionRequest(selected_option_id="opt_1")
        )
        m2 = await orch.submit_decision_and_execute(
            m.mission_id, FounderDecisionRequest(selected_option_id="opt_2")
        )
        stage_names = [t.stage_name for t in m2.telemetry]
        assert stage_names.count("6_execution_agent") == 1
        assert stage_names.count("7_audit_and_telemetry") == 1
        assert len(stage_names) == 7

        # Concurrent run guard
        m2.status = MissionStatus.RUNNING_DISCOVERY
        await repo.save(m2)
        with pytest.raises(ValueError, match="already running"):
            await orch.run_to_checkpoint(m2.mission_id)

    try:
        asyncio.run(_run())
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)
