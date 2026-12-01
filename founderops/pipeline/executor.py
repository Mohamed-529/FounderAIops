"""Stage 6: Execution Agent — generates evidence-anchored, draft-only outreach after founder checkpoint."""
from __future__ import annotations

import json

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
            l for l in leads
            if l.lead_id in allow and l.lead_id not in excluded and len(l.verified_observations) > 0
        ]
    return [
        l for l in leads
        if l.qualification_status == QualificationStatus.QUALIFIED
        and l.lead_id not in excluded
        and len(l.verified_observations) > 0
    ]


async def generate_outreach_drafts(
    leads: list[LeadEvaluation],
    spec: MissionSpec,
    checkpoint: StrategicCheckpoint,
    decision: FounderDecision,
    llm: LLMClient,
) -> tuple[list[OutreachDraft], TokenUsage, list[str]]:
    """Generate draft-only outreach strictly grounded in verified observations + founder's chosen strategy."""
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

        prompt = f"""
You are Stage 6 (Execution Agent) of FounderOps AI.
Write a short, respectful, human-ready FIRST-CONTACT EMAIL DRAFT for '{lead.business_name}' ({lead.domain}).

FOUNDER OFFER: {spec.product_offer}
CHOSEN FOUNDER STRATEGY (MUST shape positioning & CTA): {strategy_text}
FOUNDER NOTES: {decision.founder_notes or "None"}

VERIFIED EVIDENCE (use ONLY these verified facts — NEVER invent pain points, budgets, or unverified claims):
{json.dumps(verified_evidence, ensure_ascii=False, indent=2)}

STRICT RULES:
1. Draft-only: ready for a real founder to review and manually send.
2. Reference ONLY facts from VERIFIED EVIDENCE above. Never pretend we visited in person or claim they have an internal problem.
3. Explicitly reflect the CHOSEN FOUNDER STRATEGY in tone, positioning, and call-to-action.
4. Keep under 130 words, clear subject line, zero hype or spammy language.
5. Return cited_urls using ONLY exact URLs from VERIFIED EVIDENCE, and cited_facts summarizing which verified facts were used.
"""
        try:
            raw_draft, usage = await llm.generate_structured(prompt, _DraftOutput, temperature=0.2)
            usages.append(usage)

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
