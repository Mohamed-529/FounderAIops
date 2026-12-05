"""Stage 7: Audit & Telemetry Logger — verifies the 5-point Accuracy Contract and full provenance."""
from __future__ import annotations

from founderops.discovery.classifier import classify_candidate, normalize_url
from founderops.llm import merge_token_usage
from founderops.models import (
    AccuracyContractCheck,
    AuditReport,
    DomainClassification,
    MissionRun,
    QualificationStatus,
)


def build_audit_report(mission: MissionRun) -> AuditReport:
    """Programmatically verify all 5 accuracy contracts and aggregate measured telemetry."""
    notes: list[str] = []

    # 1. No fake entities: every shortlisted lead resolves to a REAL_BUSINESS public URL
    non_business_leads = [
        l.domain
        for l in mission.leads
        if classify_candidate(l.primary_url)[0] != DomainClassification.REAL_BUSINESS
    ]
    no_fake_entities = len(non_business_leads) == 0
    if not no_fake_entities:
        notes.append(f"Entity check failed for: {', '.join(non_business_leads)}")

    # 2. No unverified claims: every verified observation passed deterministic HTML or verbatim quote validation
    unverified_leaks = 0
    total_verified = 0
    total_invalid = 0
    for lead in mission.leads:
        inspected_norm = {normalize_url(u) for u in lead.pages_inspected}
        total_invalid += len(lead.invalid_evidence)
        for obs in lead.verified_observations:
            total_verified += 1
            if obs.verified_by not in {"PYTHON_HTML_INSPECTOR", "VERBATIM_QUOTE_MATCH"}:
                unverified_leaks += 1
            if normalize_url(obs.source_url) not in inspected_norm:
                unverified_leaks += 1
    no_unverified_claims = unverified_leaks == 0
    if not no_unverified_claims:
        notes.append(f"Found {unverified_leaks} observation(s) without valid deterministic provenance.")

    # 3. No false disqualifications & strict consistency:
    #    - Every DISQUALIFIED lead must have explicit factual disqualification reasons
    #    - No QUALIFIED lead may carry populated disqualification_reasons
    false_disq = [
        l.business_name
        for l in mission.leads
        if l.qualification_status == QualificationStatus.DISQUALIFIED and not l.disqualification_reasons
    ]
    contradictory_qual = [
        l.business_name
        for l in mission.leads
        if l.qualification_status == QualificationStatus.QUALIFIED and bool(l.disqualification_reasons)
    ]
    no_false_disqualifications = len(false_disq) == 0 and len(contradictory_qual) == 0
    if false_disq:
        notes.append(f"DISQUALIFIED leads missing factual reasons: {', '.join(false_disq)}")
    if contradictory_qual:
        notes.append(f"QUALIFIED leads carrying disqualification reasons: {', '.join(contradictory_qual)}")

    # 4. Evidence-driven trade-off: checkpoint exists and cites observed run patterns
    evidence_driven_tradeoff = bool(
        mission.checkpoint
        and mission.checkpoint.observed_run_patterns
        and len(mission.checkpoint.options) >= 2
    )
    if not evidence_driven_tradeoff:
        notes.append("Strategic checkpoint missing observed run patterns or counterfactual options.")

    # 5. Usable grounded outreach: every generated draft is draft-only, provenance-verified, and cites URLs
    bad_drafts = [
        d.business_name
        for d in mission.outreach_drafts
        if not d.draft_only or not d.provenance_verified or not d.cited_urls or not d.strategy_applied
    ]
    usable_grounded_outreach = len(bad_drafts) == 0
    if not usable_grounded_outreach:
        notes.append(f"Outreach provenance/draft check failed for: {', '.join(bad_drafts)}")

    token_usages = [t.token_usage for t in mission.telemetry if t.token_usage is not None]
    merged_tokens = merge_token_usage(token_usages)
    total_latency_ms = sum(t.latency_ms for t in mission.telemetry)

    return AuditReport(
        total_search_candidates=len(mission.search_candidates) + len(mission.rejected_candidates),
        rejected_non_business_candidates=len(mission.rejected_candidates),
        total_pages_fetched=len(mission.fetched_pages),
        total_domains_inspected=len(mission.leads),
        qualified_count=sum(1 for l in mission.leads if l.qualification_status == QualificationStatus.QUALIFIED),
        disqualified_count=sum(1 for l in mission.leads if l.qualification_status == QualificationStatus.DISQUALIFIED),
        insufficient_evidence_count=sum(
            1 for l in mission.leads if l.qualification_status == QualificationStatus.INSUFFICIENT_EVIDENCE
        ),
        total_verified_observations=total_verified,
        total_invalid_evidence_flagged=total_invalid,
        outreach_drafts_generated=len(mission.outreach_drafts),
        total_latency_ms=total_latency_ms,
        measured_token_usage=merged_tokens,
        accuracy_contract=AccuracyContractCheck(
            no_fake_entities=no_fake_entities,
            no_unverified_claims=no_unverified_claims,
            no_false_disqualifications=no_false_disqualifications,
            evidence_driven_tradeoff=evidence_driven_tradeoff,
            usable_grounded_outreach=usable_grounded_outreach,
            notes=notes,
        ),
        warnings=list(mission.warnings),
    )
