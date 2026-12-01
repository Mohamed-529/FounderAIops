"""End-to-end FastAPI lifecycle integration test verifying all 5 Accuracy Contracts."""
from __future__ import annotations

import shutil
from pathlib import Path
from typing import TypeVar
from uuid import uuid4

from fastapi.testclient import TestClient
from pydantic import BaseModel

from founderops.api.app import create_app
from founderops.config import Settings
from founderops.db import LocalJsonMissionRepository
from founderops.discovery.classifier import classify_candidate, extract_domain, normalize_url
from founderops.discovery.fetcher import clean_visible_text
from founderops.discovery.html_signals import extract_technical_signals
from founderops.models import (
    DomainClassification,
    FetchedPage,
    MissionSpec,
    SearchCandidate,
    StrategicCheckpoint,
    TokenUsage,
    TradeOffOption,
)
from founderops.pipeline.executor import _DraftOutput
from founderops.pipeline.orchestrator import MissionOrchestrator
from founderops.pipeline.planner import _QueryPlanOutput
from founderops.pipeline.verifier import _DomainEvidenceExtraction, _LLMObservationCandidate

T = TypeVar("T", bound=BaseModel)


class StubSearchProvider:
    async def search_queries(self, queries, max_results_per_query):
        raw = [
            ("Adyar Multi-Specialty Clinic", "https://adyarclinic.in/"),
            ("AutoMed Smart Clinic", "https://automedclinic.in/"),
            ("CloudHealth SPA Clinic", "https://cloudhealthspa.in/"),
            ("Best Clinics in Chennai - Practo", "https://www.practo.com/chennai/clinics"),
            ("Top 10 Clinics in Chennai", "https://chennaiguide.in/top-10-clinics-chennai"),
        ]
        real, rejected = [], []
        for title, url in raw:
            norm = normalize_url(url)
            cls, reason = classify_candidate(norm, title=title)
            cand = SearchCandidate(
                title=title,
                url=url,
                normalized_url=norm,
                domain=extract_domain(norm),
                query=queries[0],
                provider="stub",
                classification=cls,
                classification_reason=reason,
            )
            if cls == DomainClassification.REAL_BUSINESS:
                real.append(cand)
            else:
                rejected.append(cand)
        return real, rejected, []


class StubPageFetcher:
    HTML_FIXTURES = {
        "https://adyarclinic.in/": """
            <html><head><title>Adyar Multi-Specialty Clinic</title></head><body>
            <h1>Adyar Multi-Specialty Clinic</h1>
            <p>Serving Adyar, Chennai with cardiology, dermatology, and orthopedics since 2014.</p>
            <p>Call our front desk to schedule your visit.</p>
            <a href="tel:+914424410001">Call Reception</a>
            <a href="/careers">Join Our Team</a>
            </body></html>
        """,
        "https://adyarclinic.in/careers": """
            <html><head><title>Careers | Adyar Clinic</title></head><body>
            <h2>Open Positions</h2>
            <p>We are hiring a Front Desk Patient Coordinator to manage phone bookings and patient follow-ups.</p>
            </body></html>
        """,
        "https://automedclinic.in/": """
            <html><head><title>AutoMed Smart Clinic</title></head><body>
            <h1>AutoMed Smart Clinic Chennai</h1>
            <p>Instant digital consultations across 8 specialties.</p>
            <a href="https://wa.me/919840011111">WhatsApp Booking</a>
            <iframe src="https://calendly.com/automed/visit" title="Book Visit"></iframe>
            </body></html>
        """,
        "https://cloudhealthspa.in/": """
            <html><head><title>CloudHealth</title></head><body>
            <div id="root"></div><script src="/app.bundle.js"></script>
            </body></html>
        """,
    }

    async def fetch_domain_pages(self, candidates, max_businesses, max_total_fetches, max_pages_per_domain):
        pages: list[FetchedPage] = []
        for cand in candidates[:max_businesses]:
            html = self.HTML_FIXTURES.get(cand.normalized_url)
            if not html:
                continue
            sig = extract_technical_signals(html, cand.normalized_url)
            title, text = clean_visible_text(html, 12000)
            pages.append(
                FetchedPage(
                    url=cand.normalized_url,
                    final_url=cand.normalized_url,
                    domain=cand.domain,
                    page_role="homepage",
                    title=title,
                    text=text,
                    content_hash="hash-home",
                    technical_signals=sig,
                )
            )
            for sub in sig.high_signal_subpages[: max_pages_per_domain - 1]:
                sub_html = self.HTML_FIXTURES.get(sub)
                if sub_html:
                    sub_sig = extract_technical_signals(sub_html, sub)
                    sub_title, sub_text = clean_visible_text(sub_html, 12000)
                    pages.append(
                        FetchedPage(
                            url=sub,
                            final_url=sub,
                            domain=cand.domain,
                            page_role="subpage",
                            title=sub_title,
                            text=sub_text,
                            content_hash="hash-sub",
                            technical_signals=sub_sig,
                        )
                    )
        return pages, []


class StubLLMClient:
    async def generate_structured(self, prompt: str, schema: type[T], temperature: float = 0.1) -> tuple[T, TokenUsage]:
        usage = TokenUsage(prompt_tokens=120, candidates_tokens=80, total_tokens=200, measured=True)

        if schema is MissionSpec:
            return (
                MissionSpec(
                    product_offer="Custom AI booking and WhatsApp automation for clinics",
                    target_business_type="multi-specialty clinic",
                    geography="Chennai",
                    target_count=5,
                    ideal_signals=["phone-only booking", "hiring front desk coordinator"],
                    disqualification_signals=["existing WhatsApp widget and online booking"],
                ),
                usage,
            )

        if schema is _QueryPlanOutput:
            return (
                _QueryPlanOutput(
                    search_queries=["multi specialty clinic Chennai appointment contact"],
                    subpage_paths_to_check=["/appointment", "/careers", "/contact"],
                    rationale="Target official Chennai clinic websites.",
                ),
                usage,
            )

        if schema is _DomainEvidenceExtraction:
            if "adyarclinic.in" in prompt:
                return (
                    _DomainEvidenceExtraction(
                        business_name="Adyar Multi-Specialty Clinic",
                        observations=[
                            _LLMObservationCandidate(
                                claim="Hiring a Front Desk Patient Coordinator to manage phone bookings.",
                                source_url="https://adyarclinic.in/careers",
                                evidence_quote="hiring a Front Desk Patient Coordinator to manage phone bookings",
                            ),
                            # Deliberate unverified hallucination to test invalid_evidence trapping!
                            _LLMObservationCandidate(
                                claim="Clinic misses 40% of afternoon calls.",
                                source_url="https://adyarclinic.in/",
                                evidence_quote="misses 40% of afternoon calls",
                            ),
                        ],
                        potential_opportunities=["May benefit from automated WhatsApp appointment booking."],
                        unknowns=["Current monthly appointment volume is not publicly disclosed."],
                        rationale="Phone-only clinic actively hiring front-desk booking staff.",
                    ),
                    usage,
                )
            if "automedclinic.in" in prompt:
                return (
                    _DomainEvidenceExtraction(
                        business_name="AutoMed Smart Clinic",
                        observations=[
                            _LLMObservationCandidate(
                                claim="Offers instant digital consultations across 8 specialties.",
                                source_url="https://automedclinic.in/",
                                evidence_quote="Instant digital consultations across 8 specialties",
                            ),
                        ],
                        contradictory_or_disqualification_cues=["Already operates WhatsApp + Calendly booking."],
                    ),
                    usage,
                )
            return (
                _DomainEvidenceExtraction(
                    business_name="CloudHealth SPA Clinic",
                    observations=[],
                    unknowns=["Client-side JS app hides booking details from static HTTP fetch."],
                ),
                usage,
            )

        if schema is StrategicCheckpoint:
            return (
                StrategicCheckpoint(
                    summary="1 qualified phone-only clinic, 1 disqualified (WhatsApp + Calendly), 1 JS-rendered.",
                    observed_run_patterns=[
                        "1/3 business relies on phone-only booking and is hiring a Patient Coordinator (Adyar Multi-Specialty Clinic).",
                        "1/3 business already runs WhatsApp + Calendly and was honestly DISQUALIFIED (AutoMed Smart Clinic).",
                    ],
                    strategic_tensions=[
                        "Narrow phone-only audit vs. broader consultative discovery.",
                    ],
                    options=[
                        TradeOffOption(
                            option_id="opt_phone_only_audit",
                            label="Phone-Only Workflow Audit",
                            positioning_angle="Offer a lightweight booking workflow audit for phone-only clinics.",
                            target_segment="P1 phone-only clinics",
                            supporting_run_patterns=["Adyar Multi-Specialty Clinic uses phone-only booking and is hiring a coordinator."],
                            trade_off_risks=["Small batch size (1 P1 clinic in this run)."],
                        ),
                        TradeOffOption(
                            option_id="opt_consultative_note",
                            label="Consultative Question",
                            positioning_angle="Ask whether managing front-desk phone bookings is a current priority.",
                            target_segment="Qualified clinics",
                            supporting_run_patterns=["Front-desk hiring cue observed on /careers."],
                            trade_off_risks=["Softer CTA."],
                        ),
                    ],
                    recommended_option_id="opt_phone_only_audit",
                ),
                usage,
            )

        if schema is _DraftOutput:
            strategy_marker = "CUSTOM_STRATEGY" if "WhatsApp triage pilot" in prompt else "PHONE_ONLY_AUDIT"
            return (
                _DraftOutput(
                    subject=f"Quick idea for Adyar Multi-Specialty Clinic ({strategy_marker})",
                    body=(
                        "Hi Adyar Multi-Specialty Clinic team, noticed on your careers page that you are "
                        "hiring a Front Desk Patient Coordinator and currently handle bookings by phone. "
                        f"Strategy focus: {strategy_marker}."
                    ),
                    cited_urls=["https://adyarclinic.in/", "https://adyarclinic.in/careers"],
                    cited_facts=["Hiring Front Desk Patient Coordinator", "Phone-only booking link on homepage"],
                ),
                usage,
            )

        raise AssertionError(f"Unexpected schema in stub LLM: {schema}")


def test_full_api_mission_lifecycle_and_accuracy_contracts():
    tmp_path = Path(".pytest_tmp") / f"run_{uuid4().hex[:8]}"
    tmp_path.mkdir(parents=True, exist_ok=True)
    try:
        _run_lifecycle_assertions(tmp_path)
    finally:
        shutil.rmtree(tmp_path, ignore_errors=True)


def _run_lifecycle_assertions(tmp_path: Path):
    settings = Settings(local_data_dir=str(tmp_path), mongodb_uri="")
    repo = LocalJsonMissionRepository(tmp_path / "missions.json")
    orchestrator = MissionOrchestrator(
        settings=settings,
        repo=repo,
        llm=StubLLMClient(),
        search_provider=StubSearchProvider(),
        page_fetcher=StubPageFetcher(),
    )
    app = create_app(settings=settings, repo=repo, orchestrator=orchestrator)
    client = TestClient(app)

    # 1. Health check
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["storage_backend"] == "local_json"
    assert health.json()["storage_status"] == "connected"

    # 2. Create mission
    create_res = client.post(
        "/api/v1/missions",
        json={
            "founder_input": "I build custom AI booking and WhatsApp automation for multi-specialty clinics in Chennai.",
            "max_businesses": 5,
            "max_page_fetches": 12,
        },
    )
    assert create_res.status_code == 201
    mission_id = create_res.json()["mission_id"]
    assert create_res.json()["status"] == "CREATED"

    # 3. Run Stages 1-5 -> must pause at AWAITING_FOUNDER_DECISION
    run_res = client.post(f"/api/v1/missions/{mission_id}/run")
    assert run_res.status_code == 200
    run_data = run_res.json()
    assert run_data["status"] == "AWAITING_FOUNDER_DECISION"
    assert len(run_data["rejected_candidates"]) == 2  # Practo + listicle rejected
    assert len(run_data["leads"]) == 3

    # 4. Inspect checkpoint
    cp_res = client.get(f"/api/v1/missions/{mission_id}/checkpoint")
    assert cp_res.status_code == 200
    leads_by_domain = {l["domain"]: l for l in cp_res.json()["leads"]}

    # Verify honest adversarial qualification & invalid_evidence trapping
    adyar = leads_by_domain["adyarclinic.in"]
    assert adyar["qualification_status"] == "QUALIFIED"
    assert adyar["priority_tier"] == "P1_IMMEDIATE"
    assert len(adyar["pages_inspected"]) == 2  # Bounded 2-page same-domain inspection!
    assert len(adyar["invalid_evidence"]) == 1  # Hallucinated 40% call-miss claim trapped!

    automed = leads_by_domain["automedclinic.in"]
    assert automed["qualification_status"] == "DISQUALIFIED"
    assert automed["priority_tier"] == "DO_NOT_PURSUE"

    cloudspa = leads_by_domain["cloudhealthspa.in"]
    assert cloudspa["qualification_status"] == "INSUFFICIENT_EVIDENCE"
    assert cloudspa["priority_tier"] == "P3_MONITOR"

    # 5. Submit decision with custom strategy override -> must visibly change draft positioning!
    dec_res = client.post(
        f"/api/v1/missions/{mission_id}/decision",
        json={
            "selected_option_id": "custom",
            "custom_strategy_override": "Offer a 7-day WhatsApp triage pilot alongside phone desk.",
            "founder_notes": "Keep tone helpful and concise.",
        },
    )
    assert dec_res.status_code == 200
    completed = dec_res.json()
    assert completed["status"] == "COMPLETED"
    assert len(completed["outreach_drafts"]) == 1  # Only qualified Adyar clinic, never DISQUALIFIED or INSUFFICIENT
    draft = completed["outreach_drafts"][0]
    assert draft["business_name"] == "Adyar Multi-Specialty Clinic"
    assert draft["draft_only"] is True
    assert draft["provenance_verified"] is True
    assert "CUSTOM_STRATEGY" in draft["subject"]
    assert "https://adyarclinic.in/careers" in draft["cited_urls"]

    # 6. Verify Stage 7 Audit Report & all 5 Accuracy Contracts
    audit_res = client.get(f"/api/v1/missions/{mission_id}/audit")
    assert audit_res.status_code == 200
    audit = audit_res.json()["audit_report"]
    contract = audit["accuracy_contract"]
    assert contract["no_fake_entities"] is True
    assert contract["no_unverified_claims"] is True
    assert contract["no_false_disqualifications"] is True
    assert contract["evidence_driven_tradeoff"] is True
    assert contract["usable_grounded_outreach"] is True
    assert audit["total_invalid_evidence_flagged"] == 1
    assert audit["measured_token_usage"]["measured"] is True
    assert audit["measured_token_usage"]["total_tokens"] > 0

    # 7. Verify Phase 3 Markdown & JSON Provenance Export endpoints
    md_res = client.get(f"/api/v1/missions/{mission_id}/export/markdown")
    assert md_res.status_code == 200
    assert "text/markdown" in md_res.headers["content-type"]
    assert "Adyar Multi-Specialty Clinic" in md_res.text
    assert "DRAFT ONLY" in md_res.text
    assert "No Fake Entities:** PASS" in md_res.text

    json_res = client.get(f"/api/v1/missions/{mission_id}/export/json")
    assert json_res.status_code == 200
    assert json_res.json()["mission_id"] == mission_id
    assert len(json_res.json()["outreach_drafts"]) == 1
