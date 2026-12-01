"""Founder-ready Markdown Decision Brief & Provenance Report exporter."""
from __future__ import annotations

from founderops.models import MissionRun


def render_mission_markdown(mission: MissionRun) -> str:
    """Render a clean, shareable, provenance-backed Markdown Decision Brief for a MissionRun."""
    lines: list[str] = []
    lines.append(f"# FounderOps AI — Decision Brief (`#{mission.mission_id}`)")
    lines.append("")
    lines.append(f"- **Status:** `{mission.status.value}`")
    lines.append(f"- **Created:** {mission.created_at}")
    lines.append(f"- **Updated:** {mission.updated_at}")
    lines.append(f"- **Founder Input:** {mission.founder_input}")
    lines.append("")

    if mission.mission_spec:
        spec = mission.mission_spec
        lines.append("## 1. Structured Mission Spec")
        lines.append(f"- **Offer:** {spec.product_offer}")
        lines.append(f"- **Target Business Type:** {spec.target_business_type}")
        lines.append(f"- **Geography:** {spec.geography}")
        lines.append(f"- **Target Count:** {spec.target_count}")
        if spec.ideal_signals:
            lines.append(f"- **Ideal Signals:** {', '.join(spec.ideal_signals)}")
        if spec.disqualification_signals:
            lines.append(f"- **Disqualification Signals:** {', '.join(spec.disqualification_signals)}")
        lines.append("")

    if mission.checkpoint:
        cp = mission.checkpoint
        lines.append("## 2. Human Decision Checkpoint")
        lines.append(cp.summary)
        lines.append("")
        if cp.observed_run_patterns:
            lines.append("### Observed Patterns in This Run")
            for p in cp.observed_run_patterns:
                lines.append(f"- {p}")
            lines.append("")
        if mission.founder_decision:
            dec = mission.founder_decision
            lines.append("### Recorded Founder Decision")
            lines.append(f"- **Selected Option:** `{dec.selected_option_id}`")
            if dec.custom_strategy_override:
                lines.append(f"- **Custom Strategy Override:** {dec.custom_strategy_override}")
            if dec.founder_notes:
                lines.append(f"- **Founder Notes:** {dec.founder_notes}")
            lines.append(f"- **Decided At:** {dec.decided_at}")
            lines.append("")

    lines.append(f"## 3. Inspected Businesses & Verified Evidence ({len(mission.leads)})")
    lines.append("")
    for lead in mission.leads:
        sig = lead.technical_signals
        lines.append(
            f"### {lead.business_name} (`{lead.domain}`) — `{lead.qualification_status.value}` / `{lead.priority_tier.value}`"
        )
        lines.append(
            f"- **HTML Signals:** WhatsApp=`{sig.has_whatsapp_widget}`, Online Booking=`{sig.has_online_booking}`, "
            f"Phone-Only=`{sig.phone_only_booking_signal}`, JS-Shell=`{sig.js_shell_suspected}`"
        )
        lines.append(f"- **Inspected Pages:** {', '.join(lead.pages_inspected)}")
        if lead.disqualification_reasons:
            lines.append("- **Disqualification / Adversarial Notes:**")
            for r in lead.disqualification_reasons:
                lines.append(f"  - {r}")
        if lead.verified_observations:
            lines.append("- **Code-Verified Observations:**")
            for obs in lead.verified_observations:
                lines.append(f"  - [{obs.verified_by}] {obs.claim} ({obs.source_url})")
        if lead.invalid_evidence:
            lines.append(f"- **Rejected Unverified LLM Claims (`invalid_evidence`):** {len(lead.invalid_evidence)}")
            for inv in lead.invalid_evidence:
                lines.append(f"  - ~~{inv.claim}~~ — *{inv.rejection_reason}*")
        if lead.unknowns:
            lines.append("- **Honest Unknowns:**")
            for u in lead.unknowns:
                lines.append(f"  - {u}")
        lines.append("")

    if mission.outreach_drafts:
        lines.append(f"## 4. Draft-Only Outreach ({len(mission.outreach_drafts)})")
        lines.append("> All outreach is **DRAFT ONLY** for human review, copy, and manual send.")
        lines.append("")
        for d in mission.outreach_drafts:
            lines.append(f"### {d.business_name} (`{d.domain}`)")
            lines.append(f"- **Strategy Applied:** {d.strategy_applied}")
            lines.append(f"- **Subject:** {d.subject}")
            lines.append(f"- **Cited Sources:** {', '.join(d.cited_urls)}")
            lines.append("")
            lines.append("```text")
            lines.append(d.body)
            lines.append("```")
            lines.append("")

    if mission.audit_report:
        a = mission.audit_report
        c = a.accuracy_contract
        lines.append("## 5. Stage 7 Audit & Output Accuracy Contract")
        lines.append(f"- **No Fake Entities:** {'PASS' if c.no_fake_entities else 'FAIL'}")
        lines.append(f"- **No Unverified Claims:** {'PASS' if c.no_unverified_claims else 'FAIL'}")
        lines.append(f"- **No False Disqualifications:** {'PASS' if c.no_false_disqualifications else 'FAIL'}")
        lines.append(f"- **Evidence-Driven Trade-Off:** {'PASS' if c.evidence_driven_tradeoff else 'FAIL'}")
        lines.append(f"- **Usable Grounded Outreach:** {'PASS' if c.usable_grounded_outreach else 'FAIL'}")
        lines.append(
            f"- **Telemetry:** {a.total_pages_fetched} pages fetched, "
            f"{a.rejected_non_business_candidates} directories rejected, "
            f"{a.total_verified_observations} verified facts, "
            f"{a.total_invalid_evidence_flagged} invalid claims trapped, "
            f"{a.total_latency_ms} ms total"
        )
        if a.measured_token_usage.measured:
            lines.append(
                f"- **Measured Gemini Tokens:** {a.measured_token_usage.total_tokens} "
                f"(prompt: {a.measured_token_usage.prompt_tokens}, output: {a.measured_token_usage.candidates_tokens})"
            )
        lines.append("")

    return "\n".join(lines).strip() + "\n"
