"""Stage 5: Qualification & Trade-Off Synthesizer.

Enforces honest adversarial qualification:
- Verified existing automation/competitor (e.g., Python-detected WhatsApp + online booking) -> DISQUALIFIED
- Missing/JS-opaque data -> INSUFFICIENT_EVIDENCE (never false disqualification!)
- Verified gap + real public business site -> QUALIFIED (P1_IMMEDIATE / P2_SECONDARY)
And synthesizes a counterfactual Strategic Checkpoint grounded strictly in patterns observed in THIS run.
"""
from __future__ import annotations

from founderops.llm import LLMClient
from founderops.models import (
    LeadEvaluation,
    MissionSpec,
    PriorityTier,
    QualificationStatus,
    StrategicCheckpoint,
    TokenUsage,
    TradeOffOption,
)


def qualify_lead_deterministic(lead: LeadEvaluation) -> LeadEvaluation:
    """Apply deterministic adversarial qualification rules before strategy synthesis."""
    sig = lead.technical_signals
    reasons = list(lead.disqualification_reasons)

    # Non-JS verified facts (HTML booking/WhatsApp/tel facts or verified page-text observations)
    substantive_obs = [
        o
        for o in lead.verified_observations
        if "appears to be JS-rendered" not in o.claim
    ]

    # 1. Hard factual disqualification: active WhatsApp widget/link AND active online booking system
    if sig.has_whatsapp_widget and sig.has_online_booking:
        wa_detail = sig.whatsapp_links[0] if sig.whatsapp_links else "embedded WhatsApp widget"
        booking_detail = (
            sig.booking_iframes[0]
            if sig.booking_iframes
            else (
                sig.booking_engine_links[0]
                if sig.booking_engine_links
                else "interactive HTML appointment booking form"
            )
        )
        factual_reason = (
            f"Python HTML inspection verified existing automation: active WhatsApp ({wa_detail}) "
            f"and active online booking ({booking_detail})."
        )
        if factual_reason not in reasons:
            reasons.insert(0, factual_reason)

        lead.disqualification_reasons = reasons
        lead.qualification_status = QualificationStatus.DISQUALIFIED
        lead.evidence_confidence = "HIGH"
        lead.signal_strength = "STRONG"
        lead.opportunity_fit = "POOR_FIT"
        lead.priority_tier = PriorityTier.DO_NOT_PURSUE
        if not lead.rationale:
            lead.rationale = factual_reason
        return lead

    # 2. Honest insufficient evidence: JS-rendered shell or zero substantive verified evidence
    if (sig.js_shell_suspected and not substantive_obs) or (
        not substantive_obs and not sig.tel_links and not sig.has_online_booking and not sig.has_whatsapp_widget
    ):
        lead.disqualification_reasons = []  # Never confuse missing data with disqualification!
        lead.qualification_status = QualificationStatus.INSUFFICIENT_EVIDENCE
        lead.evidence_confidence = "UNCERTAIN"
        lead.signal_strength = "NONE"
        lead.opportunity_fit = "PARTIAL_FIT"
        lead.priority_tier = PriorityTier.P3_MONITOR
        note = "Insufficient verified public evidence to qualify or disqualify this business."
        if note not in lead.unknowns:
            lead.unknowns.append(note)
        lead.rationale = lead.rationale or note
        return lead

    # 3. Qualified Tier 1: Phone-only booking AND no WhatsApp widget detected
    if sig.phone_only_booking_signal and not sig.has_whatsapp_widget:
        lead.qualification_status = QualificationStatus.QUALIFIED
        lead.evidence_confidence = "HIGH" if len(substantive_obs) >= 2 else "MEDIUM"
        lead.signal_strength = "STRONG"
        lead.opportunity_fit = "HIGH_FIT"
        lead.priority_tier = PriorityTier.P1_IMMEDIATE
        if not lead.rationale:
            lead.rationale = (
                "Verified phone-only booking links with no online booking widget or WhatsApp automation detected."
            )
        return lead

    # 4. Qualified Tier 2: Partial automation gap (either missing online booking OR missing WhatsApp)
    if sig.phone_only_booking_signal and sig.has_whatsapp_widget:
        lead.qualification_status = QualificationStatus.QUALIFIED
        lead.evidence_confidence = "HIGH" if len(substantive_obs) >= 2 else "MEDIUM"
        lead.signal_strength = "MODERATE"
        lead.opportunity_fit = "PARTIAL_FIT"
        lead.priority_tier = PriorityTier.P2_SECONDARY
        if not lead.rationale:
            lead.rationale = (
                "WhatsApp link/widget detected, but no online booking form or engine found; "
                "phone-only booking suggests potential gap in automated scheduling."
            )
        return lead

    if sig.has_online_booking and not sig.has_whatsapp_widget:
        lead.qualification_status = QualificationStatus.QUALIFIED
        lead.evidence_confidence = "HIGH" if len(substantive_obs) >= 2 else "MEDIUM"
        lead.signal_strength = "MODERATE"
        lead.opportunity_fit = "PARTIAL_FIT"
        lead.priority_tier = PriorityTier.P2_SECONDARY
        if not lead.rationale:
            lead.rationale = (
                "Online booking detected, but no WhatsApp link/widget found on inspected pages; "
                "potential angle for WhatsApp follow-up/reminder automation."
            )
        return lead

    # 5. Verified page-text observations exist without explicit HTML booking/tel attributes
    if len(substantive_obs) >= 2:
        lead.qualification_status = QualificationStatus.QUALIFIED
        lead.evidence_confidence = "MEDIUM"
        lead.signal_strength = "WEAK"
        lead.opportunity_fit = "PARTIAL_FIT"
        lead.priority_tier = PriorityTier.P2_SECONDARY
    else:
        lead.qualification_status = QualificationStatus.INSUFFICIENT_EVIDENCE
        lead.evidence_confidence = "LOW"
        lead.signal_strength = "WEAK"
        lead.opportunity_fit = "PARTIAL_FIT"
        lead.priority_tier = PriorityTier.P3_MONITOR
        if "Booking and WhatsApp automation status could not be confirmed from inspected HTML." not in lead.unknowns:
            lead.unknowns.append(
                "Booking and WhatsApp automation status could not be confirmed from inspected HTML."
            )

    return lead


def summarize_run_patterns(leads: list[LeadEvaluation]) -> list[str]:
    """Compute 100% factual run-level patterns directly from inspected leads."""
    total = len(leads)
    if total == 0:
        return ["No real business websites were successfully fetched in this run."]

    phone_only_no_wa = [
        l for l in leads if l.technical_signals.phone_only_booking_signal and not l.technical_signals.has_whatsapp_widget
    ]
    online_no_wa = [
        l for l in leads if l.technical_signals.has_online_booking and not l.technical_signals.has_whatsapp_widget
    ]
    wa_no_booking = [
        l for l in leads if l.technical_signals.has_whatsapp_widget and not l.technical_signals.has_online_booking
    ]
    disqualified = [l for l in leads if l.qualification_status == QualificationStatus.DISQUALIFIED]
    insufficient = [l for l in leads if l.qualification_status == QualificationStatus.INSUFFICIENT_EVIDENCE]
    js_shells = [l for l in leads if l.technical_signals.js_shell_suspected]

    patterns = [
        f"Inspected {total} real public business domain(s): "
        f"{sum(1 for l in leads if l.qualification_status == QualificationStatus.QUALIFIED)} QUALIFIED, "
        f"{len(disqualified)} DISQUALIFIED, "
        f"{len(insufficient)} INSUFFICIENT_EVIDENCE."
    ]
    if phone_only_no_wa:
        names = ", ".join(l.business_name for l in phone_only_no_wa[:4])
        patterns.append(
            f"{len(phone_only_no_wa)}/{total} business(es) rely on phone-only links with no online booking or WhatsApp widget detected ({names})."
        )
    if online_no_wa:
        names = ", ".join(l.business_name for l in online_no_wa[:4])
        patterns.append(
            f"{len(online_no_wa)}/{total} business(es) already have online booking but no detected WhatsApp automation ({names})."
        )
    if wa_no_booking:
        names = ", ".join(l.business_name for l in wa_no_booking[:4])
        patterns.append(
            f"{len(wa_no_booking)}/{total} business(es) have a WhatsApp link/widget without an online booking engine ({names})."
        )
    if disqualified:
        names = ", ".join(l.business_name for l in disqualified[:4])
        patterns.append(
            f"{len(disqualified)}/{total} business(es) were honestly DISQUALIFIED after HTML inspection confirmed both WhatsApp and online booking ({names})."
        )
    if js_shells:
        names = ", ".join(l.business_name for l in js_shells[:4])
        patterns.append(
            f"{len(js_shells)}/{total} site(s) appear JS-rendered and yielded limited static HTML ({names})."
        )
    return patterns


def _deterministic_checkpoint_fallback(
    leads: list[LeadEvaluation],
    patterns: list[str],
) -> StrategicCheckpoint:
    qualified = [l for l in leads if l.qualification_status == QualificationStatus.QUALIFIED]
    p1 = [l for l in qualified if l.priority_tier == PriorityTier.P1_IMMEDIATE]
    p2 = [l for l in qualified if l.priority_tier == PriorityTier.P2_SECONDARY]

    options = [
        TradeOffOption(
            option_id="opt_phone_only_audit",
            label="Phone-Only Workflow Audit (Narrow High-Intent Focus)",
            positioning_angle=(
                "Lead with a zero-pressure booking workflow audit specifically for businesses where "
                "static HTML shows phone-only booking and no WhatsApp widget."
            ),
            target_segment=f"P1 phone-only businesses ({len(p1)} lead(s))",
            supporting_run_patterns=patterns[:2],
            trade_off_risks=[
                "Smaller target volume if few businesses in this run are strictly phone-only.",
                "Some businesses may handle bookings via unpublished channels not visible on their website.",
            ],
            is_hypothesis=len(p1) == 0,
        ),
        TradeOffOption(
            option_id="opt_whatsapp_gap_addon",
            label="WhatsApp Follow-Up & Reminder Add-On (Broader Qualified Pool)",
            positioning_angle=(
                "Position as a lightweight WhatsApp reminder and missed-inquiry layer that complements "
                "existing phone or web forms without replacing current systems."
            ),
            target_segment=f"All qualified leads ({len(qualified)} lead(s), including {len(p2)} P2 partial-fit)",
            supporting_run_patterns=patterns,
            trade_off_risks=[
                "Lower urgency for clinics that already consider web forms or phone lines sufficient.",
            ],
            is_hypothesis=len(qualified) == 0,
        ),
        TradeOffOption(
            option_id="opt_consultative_discovery",
            label="Consultative Discovery Question (Low-Assumption Validation)",
            positioning_angle=(
                "Ask a single respectful question checking whether appointment scheduling or WhatsApp "
                "follow-up is a current priority, referencing only verified website observations."
            ),
            target_segment=f"Qualified + monitorable leads ({len(qualified)} qualified)",
            supporting_run_patterns=patterns[:3],
            trade_off_risks=[
                "Softer call-to-action may produce fewer immediate demo bookings, but protects brand trust.",
            ],
            is_hypothesis=False,
        ),
    ]

    recommended = "opt_phone_only_audit" if p1 else ("opt_whatsapp_gap_addon" if qualified else "opt_consultative_discovery")
    tensions = [
        "Precision vs. Volume: Targeting only verified phone-only businesses maximizes relevance but reduces outreach count.",
        "Static HTML Visibility vs. Reality: Absence of a booking widget in static HTML is not proof of internal operational pain.",
    ]
    return StrategicCheckpoint(
        summary=(
            f"Run discovered {len(leads)} real business(es): {len(qualified)} qualified "
            f"({len(p1)} P1, {len(p2)} P2), "
            f"{sum(1 for l in leads if l.qualification_status == QualificationStatus.DISQUALIFIED)} disqualified, "
            f"{sum(1 for l in leads if l.qualification_status == QualificationStatus.INSUFFICIENT_EVIDENCE)} insufficient evidence."
        ),
        observed_run_patterns=patterns,
        strategic_tensions=tensions,
        options=options,
        recommended_option_id=recommended,
    )


async def qualify_and_build_checkpoint(
    leads: list[LeadEvaluation],
    spec: MissionSpec,
    llm: LLMClient,
) -> tuple[list[LeadEvaluation], StrategicCheckpoint, TokenUsage, list[str]]:
    """Run deterministic adversarial qualification on every lead, then synthesize the counterfactual checkpoint."""
    warnings: list[str] = []
    qualified_leads = [qualify_lead_deterministic(lead) for lead in leads]

    # Sort leads: P1_IMMEDIATE -> P2_SECONDARY -> P3_MONITOR -> DO_NOT_PURSUE
    order = {
        PriorityTier.P1_IMMEDIATE: 0,
        PriorityTier.P2_SECONDARY: 1,
        PriorityTier.P3_MONITOR: 2,
        PriorityTier.DO_NOT_PURSUE: 3,
    }
    qualified_leads.sort(key=lambda l: (order.get(l.priority_tier, 9), l.business_name.lower()))

    patterns = summarize_run_patterns(qualified_leads)

    lead_digest = [
        {
            "lead_id": l.lead_id,
            "business_name": l.business_name,
            "domain": l.domain,
            "qualification_status": l.qualification_status.value,
            "priority_tier": l.priority_tier.value,
            "phone_only": l.technical_signals.phone_only_booking_signal,
            "has_whatsapp": l.technical_signals.has_whatsapp_widget,
            "has_online_booking": l.technical_signals.has_online_booking,
            "disqualification_reasons": l.disqualification_reasons,
            "unknowns": l.unknowns[:3],
            "verified_observation_count": len(l.verified_observations),
        }
        for l in qualified_leads
    ]

    prompt = f"""
You are Stage 5 (Qualification & Trade-Off Synthesizer) of FounderOps AI.
Generate a counterfactual Strategic Checkpoint for the founder BEFORE any outreach is drafted.

MissionSpec:
{spec.model_dump_json(indent=2)}

VERIFIED RUN PATTERNS (from this exact run):
{patterns}

LEAD DIGEST (from this exact run):
{lead_digest}

STRICT RULES:
1. Every strategic tension and trade-off option MUST cite real patterns observed in THIS EXACT RUN (no generic startup advice).
2. Provide exactly 3 distinct counterfactual options with clear option_ids (e.g., "opt_phone_only_audit", "opt_whatsapp_gap_addon", "opt_consultative_discovery").
3. For any option where evidence in this run is sparse, set is_hypothesis=true honestly.
4. Preserve all factual observed_run_patterns accurately.
5. Set recommended_option_id to one of your 3 option_ids.
"""
    usage = TokenUsage(measured=False)
    try:
        checkpoint, usage = await llm.generate_structured(prompt, StrategicCheckpoint, temperature=0.15)
        # Ensure real observed patterns are always preserved verbatim in the checkpoint
        if not checkpoint.observed_run_patterns:
            checkpoint.observed_run_patterns = patterns
        if len(checkpoint.options) < 2:
            warnings.append("LLM returned fewer than 2 checkpoint options; merged deterministic fallback options.")
            checkpoint = _deterministic_checkpoint_fallback(qualified_leads, patterns)
        else:
            valid_ids = {o.option_id for o in checkpoint.options}
            if checkpoint.recommended_option_id not in valid_ids:
                checkpoint.recommended_option_id = checkpoint.options[0].option_id
    except Exception as exc:
        warnings.append(f"Stage 5 LLM checkpoint synthesis failed ({type(exc).__name__}): {exc}; used deterministic fallback.")
        checkpoint = _deterministic_checkpoint_fallback(qualified_leads, patterns)

    return qualified_leads, checkpoint, usage, warnings
