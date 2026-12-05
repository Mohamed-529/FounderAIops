"""Stage 5: Qualification & Trade-Off Synthesizer (3-Way OfferCategory Engine).

Splits deterministic adversarial qualification cleanly by MissionSpec.offer_category:
1. BOOKING_AUTOMATION:
   - WhatsApp + online booking -> factual DISQUALIFIED (already automated).
   - Phone-only without WhatsApp -> P1_IMMEDIATE.
2. WEBSITE_OR_DIGITAL_UPGRADE:
   - Modern dynamic stack + active e-commerce/portal -> factual DISQUALIFIED.
   - Static site with zero digital inquiry/booking forms -> P1_IMMEDIATE.
3. NON_SOFTWARE_B2B_OR_OPS (Signal Flip):
   - WhatsApp + online booking = active, reachable business (POSITIVE signal, NEVER disqualifies!).
   - Verified mailto: / inquiry form + domain page-text match -> P1_IMMEDIATE.
   - Only disqualified if explicit factual non-fit/competitor cues exist; missing data -> INSUFFICIENT_EVIDENCE.
"""
from __future__ import annotations

from founderops.llm import LLMClient
from founderops.models import (
    LeadEvaluation,
    MissionSpec,
    OfferCategory,
    PriorityTier,
    QualificationStatus,
    StrategicCheckpoint,
    TokenUsage,
    TradeOffOption,
)


def _apply_disqualified(lead: LeadEvaluation, reasons: list[str]) -> LeadEvaluation:
    lead.disqualification_reasons = [r.strip() for r in reasons if r and r.strip()]
    lead.qualification_status = QualificationStatus.DISQUALIFIED
    lead.evidence_confidence = "HIGH"
    lead.signal_strength = "STRONG"
    lead.opportunity_fit = "POOR_FIT"
    lead.priority_tier = PriorityTier.DO_NOT_PURSUE
    if not lead.rationale and lead.disqualification_reasons:
        lead.rationale = lead.disqualification_reasons[0]
    return lead


def _qualify_booking_automation(lead: LeadEvaluation, substantive_obs: list) -> LeadEvaluation:
    sig = lead.technical_signals
    reasons = [r.strip() for r in lead.disqualification_reasons if r and r.strip()]

    # 1. Hard factual disqualification: active WhatsApp widget/link AND active online booking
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
        return _apply_disqualified(lead, reasons)

    # 1b. Strict consistency: any verified Stage 4 disqualification reason (wrong city, demo site, marketplace, non-fit)
    if reasons:
        return _apply_disqualified(lead, reasons)

    # 2. Honest insufficient evidence
    if (sig.js_shell_suspected and not substantive_obs) or (
        not substantive_obs and not sig.tel_links and not sig.has_online_booking and not sig.has_whatsapp_widget
    ):
        lead.disqualification_reasons = []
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

    # 3. Tier 1: Phone-only booking AND no WhatsApp widget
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

    # 4. Tier 2: Partial automation gap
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


def _qualify_website_upgrade(lead: LeadEvaluation, substantive_obs: list) -> LeadEvaluation:
    sig = lead.technical_signals
    reasons = [r.strip() for r in lead.disqualification_reasons if r and r.strip()]

    # 1. Factual disqualification: modern dynamic stack / active e-commerce or online booking portal already deployed
    if sig.has_ecommerce_or_portal and (sig.js_shell_suspected or sig.has_online_booking):
        factual_reason = (
            "HTML inspection verified an active modern e-commerce/checkout or booking portal already deployed."
        )
        if factual_reason not in reasons:
            reasons.insert(0, factual_reason)
        return _apply_disqualified(lead, reasons)

    # 1b. Strict consistency: any verified Stage 4 disqualification reason (marketplace, wrong geography, demo site, etc.)
    if reasons:
        return _apply_disqualified(lead, reasons)

    # 2. Honest insufficient evidence
    if not substantive_obs and not sig.tel_links and not sig.mailto_links and not sig.has_contact_or_inquiry_form:
        lead.disqualification_reasons = []
        lead.qualification_status = QualificationStatus.INSUFFICIENT_EVIDENCE
        lead.evidence_confidence = "UNCERTAIN"
        lead.signal_strength = "NONE"
        lead.opportunity_fit = "PARTIAL_FIT"
        lead.priority_tier = PriorityTier.P3_MONITOR
        return lead

    # 3. Top Priority: static HTML with zero digital inquiry/booking forms and no e-commerce portal
    if not sig.has_contact_or_inquiry_form and not sig.has_online_booking and not sig.has_ecommerce_or_portal:
        lead.qualification_status = QualificationStatus.QUALIFIED
        lead.evidence_confidence = "HIGH" if len(substantive_obs) >= 2 else "MEDIUM"
        lead.signal_strength = "STRONG"
        lead.opportunity_fit = "HIGH_FIT"
        lead.priority_tier = PriorityTier.P1_IMMEDIATE
        lead.rationale = lead.rationale or (
            "Static website with zero online inquiry/booking forms or e-commerce capabilities detected."
        )
        return lead

    lead.qualification_status = QualificationStatus.QUALIFIED
    lead.evidence_confidence = "MEDIUM"
    lead.signal_strength = "MODERATE"
    lead.opportunity_fit = "PARTIAL_FIT"
    lead.priority_tier = PriorityTier.P2_SECONDARY
    lead.rationale = lead.rationale or "Active business website with room for digital or conversion upgrade."
    return lead


def _qualify_non_software_b2b(lead: LeadEvaluation, substantive_obs: list) -> LeadEvaluation:
    """Signal Flip for Physical/Ops/Advisory/Partnership B2B:
    WhatsApp + Online Booking = active, reachable business (POSITIVE signal, NEVER disqualifies!).
    """
    sig = lead.technical_signals
    page_text_obs = [o for o in substantive_obs if o.source_type == "PAGE_TEXT"]

    has_direct_b2b_channel = bool(sig.mailto_links or sig.has_contact_or_inquiry_form)
    has_any_contact_channel = bool(
        has_direct_b2b_channel or sig.tel_links or sig.has_whatsapp_widget or sig.has_online_booking
    )

    # Clear any booking/WhatsApp-based disqualification notes if an LLM mistakenly echoed software criteria
    filtered_disq = [
        r.strip()
        for r in lead.disqualification_reasons
        if r
        and r.strip()
        and not (
            ("whatsapp" in r.lower() or "booking" in r.lower() or "calendly" in r.lower())
            and "competitor" not in r.lower()
            and "already supplies" not in r.lower()
        )
    ]
    lead.disqualification_reasons = filtered_disq

    # 0. Strict consistency: if substantive non-fit disqualification reasons remain (wrong city, academic/mock site,
    #    multi-vendor marketplace, direct competitor), strictly force DISQUALIFIED (never QUALIFIED!).
    if filtered_disq:
        return _apply_disqualified(lead, filtered_disq)

    # 1. Honest insufficient evidence: JS shell or empty site with no verified facts & no contact channels
    if (sig.js_shell_suspected and not page_text_obs and not has_any_contact_channel) or (
        not substantive_obs and not has_any_contact_channel
    ):
        lead.disqualification_reasons = []
        lead.qualification_status = QualificationStatus.INSUFFICIENT_EVIDENCE
        lead.evidence_confidence = "UNCERTAIN"
        lead.signal_strength = "NONE"
        lead.opportunity_fit = "PARTIAL_FIT"
        lead.priority_tier = PriorityTier.P3_MONITOR
        note = "Insufficient verified public details or contact channels to confirm B2B fit."
        if note not in lead.unknowns:
            lead.unknowns.append(note)
        lead.rationale = lead.rationale or note
        return lead

    # 2. Top Priority: direct email/inquiry form (or active WhatsApp + booking) + verified page-text domain fit
    is_active_digital_business = bool(sig.has_whatsapp_widget and sig.has_online_booking)
    if (has_direct_b2b_channel or is_active_digital_business) and (
        len(page_text_obs) >= 1 or len(substantive_obs) >= 2
    ):
        lead.qualification_status = QualificationStatus.QUALIFIED
        lead.evidence_confidence = "HIGH" if len(substantive_obs) >= 2 else "MEDIUM"
        lead.signal_strength = "STRONG"
        lead.opportunity_fit = "HIGH_FIT"
        lead.priority_tier = PriorityTier.P1_IMMEDIATE
        if not lead.rationale:
            channels = []
            if sig.mailto_links:
                channels.append("direct email")
            if sig.has_contact_or_inquiry_form:
                channels.append("inquiry form")
            if sig.has_whatsapp_widget:
                channels.append("WhatsApp")
            if sig.tel_links:
                channels.append("phone")
            lead.rationale = (
                f"Active, reachable B2B prospect ({', '.join(channels) or 'verified website'}) "
                f"with {len(substantive_obs)} code-verified fact(s)."
            )
        return lead

    # 3. Strong Secondary: reachable business or verified page-text observations
    if has_any_contact_channel or len(page_text_obs) >= 1:
        lead.qualification_status = QualificationStatus.QUALIFIED
        lead.evidence_confidence = "MEDIUM" if len(substantive_obs) >= 2 else "LOW"
        lead.signal_strength = "MODERATE" if has_any_contact_channel else "WEAK"
        lead.opportunity_fit = "PARTIAL_FIT"
        lead.priority_tier = PriorityTier.P2_SECONDARY
        lead.rationale = lead.rationale or (
            "Verified real business website with public contact channels; review details before outreach."
        )
        return lead

    lead.qualification_status = QualificationStatus.INSUFFICIENT_EVIDENCE
    lead.evidence_confidence = "LOW"
    lead.signal_strength = "WEAK"
    lead.opportunity_fit = "PARTIAL_FIT"
    lead.priority_tier = PriorityTier.P3_MONITOR
    return lead


def qualify_lead_deterministic(
    lead: LeadEvaluation,
    offer_category: OfferCategory = OfferCategory.BOOKING_AUTOMATION,
) -> LeadEvaluation:
    """Apply deterministic adversarial qualification rules tailored to MissionSpec.offer_category."""
    substantive_obs = [
        o for o in lead.verified_observations if "appears to be JS-rendered" not in o.claim
    ]

    if offer_category == OfferCategory.BOOKING_AUTOMATION:
        return _qualify_booking_automation(lead, substantive_obs)
    if offer_category == OfferCategory.WEBSITE_OR_DIGITAL_UPGRADE:
        return _qualify_website_upgrade(lead, substantive_obs)
    return _qualify_non_software_b2b(lead, substantive_obs)


def summarize_run_patterns(
    leads: list[LeadEvaluation],
    offer_category: OfferCategory = OfferCategory.BOOKING_AUTOMATION,
) -> list[str]:
    """Compute 100% factual run-level patterns directly from inspected leads."""
    total = len(leads)
    if total == 0:
        return ["No real business websites were successfully fetched in this run."]

    qualified = [l for l in leads if l.qualification_status == QualificationStatus.QUALIFIED]
    disqualified = [l for l in leads if l.qualification_status == QualificationStatus.DISQUALIFIED]
    insufficient = [l for l in leads if l.qualification_status == QualificationStatus.INSUFFICIENT_EVIDENCE]
    js_shells = [l for l in leads if l.technical_signals.js_shell_suspected]

    patterns = [
        f"Inspected {total} real public business domain(s): "
        f"{len(qualified)} qualified, {len(disqualified)} disqualified, {len(insufficient)} need manual check."
    ]

    if offer_category == OfferCategory.BOOKING_AUTOMATION:
        phone_only_no_wa = [
            l
            for l in leads
            if l.technical_signals.phone_only_booking_signal and not l.technical_signals.has_whatsapp_widget
        ]
        online_no_wa = [
            l
            for l in leads
            if l.technical_signals.has_online_booking and not l.technical_signals.has_whatsapp_widget
        ]
        wa_no_booking = [
            l
            for l in leads
            if l.technical_signals.has_whatsapp_widget and not l.technical_signals.has_online_booking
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
                f"{len(disqualified)}/{total} business(es) were honestly disqualified after HTML inspection confirmed both WhatsApp and online booking ({names})."
            )
    else:
        direct_email = [l for l in leads if l.technical_signals.mailto_links]
        inquiry_forms = [l for l in leads if l.technical_signals.has_contact_or_inquiry_form]
        active_wa = [l for l in leads if l.technical_signals.has_whatsapp_widget]
        if direct_email:
            names = ", ".join(l.business_name for l in direct_email[:4])
            patterns.append(
                f"{len(direct_email)}/{total} business(es) publish direct email contact addresses ({names})."
            )
        if inquiry_forms:
            names = ", ".join(l.business_name for l in inquiry_forms[:4])
            patterns.append(
                f"{len(inquiry_forms)}/{total} business(es) offer active online inquiry or booking forms ({names})."
            )
        if active_wa:
            names = ", ".join(l.business_name for l in active_wa[:4])
            patterns.append(
                f"{len(active_wa)}/{total} business(es) maintain active WhatsApp channels for fast B2B reachability ({names})."
            )

    if js_shells:
        names = ", ".join(l.business_name for l in js_shells[:4])
        patterns.append(
            f"{len(js_shells)}/{total} site(s) appear dynamically rendered and yielded limited static preview ({names})."
        )
    return patterns


def _deterministic_checkpoint_fallback(
    leads: list[LeadEvaluation],
    patterns: list[str],
    offer_category: OfferCategory = OfferCategory.BOOKING_AUTOMATION,
) -> StrategicCheckpoint:
    qualified = [l for l in leads if l.qualification_status == QualificationStatus.QUALIFIED]
    p1 = [l for l in qualified if l.priority_tier == PriorityTier.P1_IMMEDIATE]
    p2 = [l for l in qualified if l.priority_tier == PriorityTier.P2_SECONDARY]

    if offer_category == OfferCategory.BOOKING_AUTOMATION:
        options = [
            TradeOffOption(
                option_id="opt_phone_only_audit",
                label="Phone-Only Workflow Audit",
                positioning_angle=(
                    "Lead with a zero-pressure booking workflow audit for businesses where "
                    "inspected pages show phone-only booking and no WhatsApp widget."
                ),
                target_segment=f"Top-priority phone-only businesses ({len(p1)} lead(s))",
                supporting_run_patterns=patterns[:2],
                trade_off_risks=["Smaller volume if few businesses in this run are strictly phone-only."],
                is_hypothesis=len(p1) == 0,
            ),
            TradeOffOption(
                option_id="opt_whatsapp_gap_addon",
                label="WhatsApp Follow-Up & Reminder Add-On",
                positioning_angle=(
                    "Position as a lightweight WhatsApp reminder layer that complements existing "
                    "phone or web forms without replacing current systems."
                ),
                target_segment=f"All qualified prospects ({len(qualified)} lead(s), including {len(p2)} secondary)",
                supporting_run_patterns=patterns,
                trade_off_risks=["Lower urgency for businesses satisfied with current web forms."],
                is_hypothesis=len(qualified) == 0,
            ),
            TradeOffOption(
                option_id="opt_consultative_discovery",
                label="Consultative Discovery Question",
                positioning_angle=(
                    "Ask a single respectful question checking whether appointment scheduling or WhatsApp "
                    "follow-up is a current priority, referencing only verified website observations."
                ),
                target_segment=f"Qualified prospects ({len(qualified)})",
                supporting_run_patterns=patterns[:3],
                trade_off_risks=["Softer CTA may convert slower, but protects brand trust."],
                is_hypothesis=False,
            ),
        ]
        recommended = "opt_phone_only_audit" if p1 else ("opt_whatsapp_gap_addon" if qualified else "opt_consultative_discovery")
    else:
        options = [
            TradeOffOption(
                option_id="opt_direct_pilot",
                label="Low-Friction Trial / Sample Proposal",
                positioning_angle=(
                    "Propose a small, no-commitment trial batch, sample kit, or pilot session tailored "
                    "to the verified services/programs listed on each prospect's website."
                ),
                target_segment=f"Top-priority reachable prospects ({len(p1)} lead(s))",
                supporting_run_patterns=patterns[:2],
                trade_off_risks=["Requires fulfilling a small initial sample or pilot up front."],
                is_hypothesis=len(p1) == 0,
            ),
            TradeOffOption(
                option_id="opt_cost_ops_value",
                label="Operational Reliability & Margin Angle",
                positioning_angle=(
                    "Focus on local reliability, turnaround speed, or cost predictability anchored "
                    "in each business's verified footprint and offerings."
                ),
                target_segment=f"All qualified prospects ({len(qualified)} lead(s))",
                supporting_run_patterns=patterns,
                trade_off_risks=["Prospects with locked annual vendors may defer until renewal cycle."],
                is_hypothesis=len(qualified) == 0,
            ),
            TradeOffOption(
                option_id="opt_consultative_intro",
                label="Brief Relationship Introduction",
                positioning_angle=(
                    "Send a concise, respectful founder-to-founder intro referencing verified page facts "
                    "and asking who handles vendor or partnership decisions."
                ),
                target_segment=f"Qualified prospects ({len(qualified)})",
                supporting_run_patterns=patterns[:3],
                trade_off_risks=["Requires a follow-up step to reach the exact decision maker."],
                is_hypothesis=False,
            ),
        ]
        recommended = "opt_direct_pilot" if p1 else ("opt_cost_ops_value" if qualified else "opt_consultative_intro")

    tensions = [
        "Focus vs. Reach: Narrowing strictly to top-priority prospects improves relevance while reducing total volume.",
        "Public Website vs. Internal Readiness: Verified public channels confirm reachability, not active procurement timelines.",
    ]
    return StrategicCheckpoint(
        summary=(
            f"Run discovered {len(leads)} real business(es): {len(qualified)} qualified "
            f"({len(p1)} top-priority, {len(p2)} secondary), "
            f"{sum(1 for l in leads if l.qualification_status == QualificationStatus.DISQUALIFIED)} disqualified, "
            f"{sum(1 for l in leads if l.qualification_status == QualificationStatus.INSUFFICIENT_EVIDENCE)} need manual check."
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
    """Run category-aware deterministic qualification on every lead, then synthesize the counterfactual checkpoint."""
    warnings: list[str] = []
    qualified_leads = [qualify_lead_deterministic(lead, offer_category=spec.offer_category) for lead in leads]

    order = {
        PriorityTier.P1_IMMEDIATE: 0,
        PriorityTier.P2_SECONDARY: 1,
        PriorityTier.P3_MONITOR: 2,
        PriorityTier.DO_NOT_PURSUE: 3,
    }
    qualified_leads.sort(key=lambda l: (order.get(l.priority_tier, 9), l.business_name.lower()))

    patterns = summarize_run_patterns(qualified_leads, offer_category=spec.offer_category)

    lead_digest = [
        {
            "lead_id": l.lead_id,
            "business_name": l.business_name,
            "domain": l.domain,
            "qualification_status": l.qualification_status.value,
            "priority_tier": l.priority_tier.value,
            "has_email": bool(l.technical_signals.mailto_links),
            "has_inquiry_form": l.technical_signals.has_contact_or_inquiry_form,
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
2. Tailor positioning options strictly to the founder's actual offer ({spec.product_offer}) and category ({spec.offer_category.value}).
3. Use natural human language in all text fields (avoid raw enum tokens like P1_IMMEDIATE or INSUFFICIENT_EVIDENCE).
4. Provide exactly 3 distinct counterfactual options with clear option_ids.
5. For any option where evidence in this run is sparse, set is_hypothesis=true honestly.
6. Set recommended_option_id to one of your 3 option_ids.
"""
    usage = TokenUsage(measured=False)
    try:
        checkpoint, usage = await llm.generate_structured(prompt, StrategicCheckpoint, temperature=0.15)
        if not checkpoint.observed_run_patterns:
            checkpoint.observed_run_patterns = patterns
        if len(checkpoint.options) < 2:
            warnings.append("LLM returned fewer than 2 checkpoint options; used deterministic fallback options.")
            checkpoint = _deterministic_checkpoint_fallback(qualified_leads, patterns, spec.offer_category)
        else:
            valid_ids = {o.option_id for o in checkpoint.options}
            if checkpoint.recommended_option_id not in valid_ids:
                checkpoint.recommended_option_id = checkpoint.options[0].option_id
    except Exception as exc:
        warnings.append(f"Stage 5 LLM checkpoint synthesis failed ({type(exc).__name__}): {exc}; used deterministic fallback.")
        checkpoint = _deterministic_checkpoint_fallback(qualified_leads, patterns, spec.offer_category)

    return qualified_leads, checkpoint, usage, warnings
