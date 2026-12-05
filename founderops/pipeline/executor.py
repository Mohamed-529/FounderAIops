"""Stage 6: Execution Agent — generates evidence-anchored, draft-only outreach after founder checkpoint.

Prevents strategy-hook contradictions by injecting per-lead verified technical signal guardrails
and running a deterministic post-generation contradiction check against lead.technical_signals.
"""
from __future__ import annotations

import json
import re

from pydantic import BaseModel, Field

from founderops.discovery.classifier import normalize_url
from founderops.llm import LLMClient, merge_token_usage
from founderops.models import (
    FounderDecision,
    LeadEvaluation,
    MissionSpec,
    OutreachDraft,
    QualificationStatus,
    StrategicCheckpoint,
    TokenUsage,
)


class _DraftOutput(BaseModel):
    subject: str
    body: str
    cited_urls: list[str] = Field(default_factory=list)
    cited_facts: list[str] = Field(default_factory=list)


_FALSE_WHATSAPP_PRESENCE_PATTERNS = (
    re.compile(
        r"\b(already|currently)\s+(maintain|maintains|use|uses|using|have|has|run|runs|offer|offers|handle|handles)[^.!\n]{0,60}\bwhatsapp\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(your|an?)\s+(active|existing|current)\s+[^.!\n]{0,35}\bwhatsapp\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(noticed|saw|see)\s+(that\s+)?(you|your|the\s+\w+)\s+[^.!\n]{0,45}\bwhatsapp\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bwhatsapp\s+(widget|button|presence|channel|chat)\s+(on\s+your\s+site|you\s+already|is\s+active)",
        re.IGNORECASE,
    ),
    re.compile(
        r"\bsince\s+you\s+[^.!\n]{0,50}\bwhatsapp\b",
        re.IGNORECASE,
    ),
)

_FALSE_ONLINE_BOOKING_PATTERNS = (
    re.compile(
        r"\b(already|currently)\s+(have|has|use|uses|using|offer|offers|run|runs)\s+[^.!\n]{0,50}\b(online\s+(appointment\s+)?booking|booking\s+widget|booking\s+portal|appointment\s+form)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(your|an?)\s+(active|existing)\s+(online\s+booking|booking\s+widget|appointment\s+form)\b",
        re.IGNORECASE,
    ),
)


def resolve_strategy_text(decision: FounderDecision, checkpoint: StrategicCheckpoint) -> str:
    if decision.selected_option_id == "monitor_only":
        return "Monitor only — no outreach drafts requested."
    if decision.custom_strategy_override and decision.custom_strategy_override.strip():
        return f"Founder custom strategy: {decision.custom_strategy_override.strip()}"
    for opt in checkpoint.options:
        if opt.option_id == decision.selected_option_id:
            return f"{opt.label} — {opt.positioning_angle}"
    return f"Selected option '{decision.selected_option_id}'"


def select_target_leads(
    leads: list[LeadEvaluation],
    decision: FounderDecision,
) -> list[LeadEvaluation]:
    """Honor founder lead inclusions/exclusions and never draft for DISQUALIFIED leads unless explicitly included."""
    excluded = set(decision.excluded_lead_ids)
    if decision.included_lead_ids is not None:
        allow = set(decision.included_lead_ids)
        return [
            l
            for l in leads
            if l.lead_id in allow and l.lead_id not in excluded and len(l.verified_observations) > 0
        ]
    return [
        l
        for l in leads
        if l.qualification_status == QualificationStatus.QUALIFIED
        and not l.disqualification_reasons
        and l.lead_id not in excluded
        and len(l.verified_observations) > 0
    ]


def _lead_evidence_mentions(lead: LeadEvaluation, keyword: str) -> bool:
    kw = keyword.lower()
    return any(
        kw in o.claim.lower() or kw in o.evidence_quote.lower()
        for o in lead.verified_observations
    )


def build_lead_forbidden_claims(lead: LeadEvaluation) -> list[str]:
    """Explicit per-lead negative constraints so strategy hooks never contradict verified HTML signals."""
    sig = lead.technical_signals
    forbidden: list[str] = []

    if not sig.has_whatsapp_widget and not _lead_evidence_mentions(lead, "whatsapp"):
        forbidden.append(
            "DO NOT claim or imply this business already uses WhatsApp, has an active WhatsApp presence, "
            "or has a WhatsApp widget on its website (has_whatsapp_widget=False)."
        )
    if not sig.has_online_booking and not _lead_evidence_mentions(lead, "online booking"):
        forbidden.append(
            "DO NOT claim or imply this business already has an online booking widget or appointment portal "
            "(has_online_booking=False)."
        )
    if not sig.has_contact_or_inquiry_form:
        forbidden.append(
            "DO NOT claim or imply this business has an online inquiry or contact form on its website "
            "(has_contact_or_inquiry_form=False)."
        )
    return forbidden


def detect_draft_signal_contradictions(draft_text: str, lead: LeadEvaluation) -> list[str]:
    """Deterministically catch outreach copy claiming website features contradicted by Stage 3/4 evidence."""
    sig = lead.technical_signals
    contradictions: list[str] = []

    if not sig.has_whatsapp_widget and not _lead_evidence_mentions(lead, "whatsapp"):
        for pat in _FALSE_WHATSAPP_PRESENCE_PATTERNS:
            if pat.search(draft_text):
                contradictions.append(
                    "Draft claims or implies an existing WhatsApp widget/presence, but Stage 3/4 verified has_whatsapp_widget=False."
                )
                break

    if not sig.has_online_booking and not _lead_evidence_mentions(lead, "online booking"):
        for pat in _FALSE_ONLINE_BOOKING_PATTERNS:
            if pat.search(draft_text):
                contradictions.append(
                    "Draft claims or implies an existing online booking system, but Stage 3/4 verified has_online_booking=False."
                )
                break

    return contradictions


async def generate_outreach_drafts(
    leads: list[LeadEvaluation],
    spec: MissionSpec,
    checkpoint: StrategicCheckpoint,
    decision: FounderDecision,
    llm: LLMClient,
) -> tuple[list[OutreachDraft], TokenUsage, list[str]]:
    """Generate draft-only outreach strictly grounded in per-lead verified observations & signals."""
    warnings: list[str] = []
    if decision.selected_option_id == "monitor_only":
        return [], TokenUsage(measured=False), warnings

    strategy_text = resolve_strategy_text(decision, checkpoint)
    target_leads = select_target_leads(leads, decision)

    drafts: list[OutreachDraft] = []
    usages: list[TokenUsage] = []

    for lead in target_leads:
        verified_evidence = [
            {
                "claim": obs.claim,
                "quote": obs.evidence_quote,
                "url": obs.source_url,
                "verified_by": obs.verified_by,
            }
            for obs in lead.verified_observations
        ]
        allowed_urls = {normalize_url(obs.source_url): obs.source_url for obs in lead.verified_observations}
        forbidden_claims = build_lead_forbidden_claims(lead)
        verified_signals_digest = {
            "has_whatsapp_widget": lead.technical_signals.has_whatsapp_widget,
            "has_online_booking": lead.technical_signals.has_online_booking,
            "has_contact_or_inquiry_form": lead.technical_signals.has_contact_or_inquiry_form,
            "phone_only_booking_signal": lead.technical_signals.phone_only_booking_signal,
            "direct_emails_found": len(lead.technical_signals.mailto_links),
        }

        base_prompt = f"""
You are Stage 6 (Execution Agent) of FounderOps AI.
Write a short, respectful, human-ready FIRST-CONTACT EMAIL DRAFT for '{lead.business_name}' ({lead.domain}).

FOUNDER OFFER: {spec.product_offer}
CHOSEN FOUNDER STRATEGY (adapt carefully to THIS business's verified facts): {strategy_text}
FOUNDER NOTES: {decision.founder_notes or "None"}

VERIFIED TECHNICAL SIGNALS FOR THIS SPECIFIC BUSINESS:
{json.dumps(verified_signals_digest, indent=2)}

MANDATORY NEGATIVE CONSTRAINTS (NEVER VIOLATE THESE):
{json.dumps(forbidden_claims, ensure_ascii=False, indent=2)}

VERIFIED EVIDENCE (use ONLY these verified facts — NEVER invent features, widgets, pain points, or budgets):
{json.dumps(verified_evidence, ensure_ascii=False, indent=2)}

STRICT RULES:
1. Draft-only: ready for a real founder to review and manually send.
2. Reference ONLY facts from VERIFIED EVIDENCE above.
3. If the chosen overall strategy mentions a website feature (such as an existing WhatsApp widget or online booking form) that is FALSE for THIS specific business, DO NOT claim they have it — smoothly tailor the opening hook to the actual verified facts for THIS business instead!
4. Keep under 130 words, clear subject line, zero hype or spammy language.
5. Return cited_urls using ONLY exact URLs from VERIFIED EVIDENCE, and cited_facts summarizing which verified facts were used.
"""
        try:
            raw_draft, usage = await llm.generate_structured(base_prompt, _DraftOutput, temperature=0.2)
            usages.append(usage)

            # Deterministic contradiction guard with 1 corrective retry
            contradictions = detect_draft_signal_contradictions(
                f"{raw_draft.subject}\n{raw_draft.body}", lead
            )
            if contradictions:
                correction_prompt = (
                    base_prompt
                    + "\n\nCORRECTION REQUIRED — YOUR PREVIOUS DRAFT VIOLATED VERIFIED EVIDENCE:\n"
                    + "\n".join(f"- {c}" for c in contradictions)
                    + "\nRewrite the email cleanly using ONLY facts verified for THIS business."
                )
                raw_draft, retry_usage = await llm.generate_structured(
                    correction_prompt, _DraftOutput, temperature=0.1
                )
                usages.append(retry_usage)
                contradictions = detect_draft_signal_contradictions(
                    f"{raw_draft.subject}\n{raw_draft.body}", lead
                )
                if contradictions:
                    warnings.append(
                        f"Outreach draft for '{lead.business_name}' suppressed due to signal contradiction: "
                        + "; ".join(contradictions)
                    )
                    continue

            # Deterministic citation verification
            validated_urls: list[str] = []
            for u in raw_draft.cited_urls:
                nu = normalize_url(u)
                if nu in allowed_urls and allowed_urls[nu] not in validated_urls:
                    validated_urls.append(allowed_urls[nu])

            if not validated_urls:
                warnings.append(
                    f"Outreach draft for '{lead.business_name}' suppressed because LLM cited no verified URLs."
                )
                continue

            drafts.append(
                OutreachDraft(
                    lead_id=lead.lead_id,
                    business_name=lead.business_name,
                    domain=lead.domain,
                    channel="email",
                    subject=raw_draft.subject.strip(),
                    body=raw_draft.body.strip(),
                    strategy_applied=strategy_text,
                    cited_urls=validated_urls,
                    cited_facts=[f.strip() for f in raw_draft.cited_facts if f.strip()],
                    provenance_verified=True,
                    draft_only=True,
                )
            )
        except Exception as exc:
            warnings.append(
                f"Stage 6 outreach drafting failed for '{lead.business_name}' ({type(exc).__name__}): {exc}"
            )

    return drafts, merge_token_usage(usages), warnings
