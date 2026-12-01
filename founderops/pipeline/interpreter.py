"""Stage 1: Goal Interpreter — converts raw founder input into a structured MissionSpec JSON."""
from __future__ import annotations

from founderops.llm import LLMClient
from founderops.models import MissionSpec, TokenUsage


async def interpret_mission(
    founder_input: str,
    max_businesses: int,
    llm: LLMClient,
) -> tuple[MissionSpec, TokenUsage]:
    prompt = f"""
You are Stage 1 (Goal Interpreter) of FounderOps AI, a precision Signal-to-Decision Engine.
Convert the founder's plain-language request into a structured MissionSpec JSON.

Rules:
- Keep scope intentionally small and focused: target_count must be {max_businesses} (between 1 and 8).
- product_offer: concise summary of what the founder builds/offers.
- target_business_type: exact type of real public business to discover (e.g., "multi-specialty clinic").
- geography: city/region explicitly mentioned (or "unspecified" if none).
- ideal_signals: 3-5 verifiable public-web signals indicating fit (e.g., phone-only booking, no online booking form, hiring receptionist/coordinator, multiple specialties).
- disqualification_signals: 2-4 verifiable public-web signals indicating the business already solved the problem or is not a fit (e.g., active WhatsApp booking widget + online booking portal already deployed).
- outreach_goal: always draft-only, respectful, evidence-grounded first contact.

Founder Input:
{founder_input}
"""
    spec, usage = await llm.generate_structured(prompt, MissionSpec, temperature=0.1)
    spec.target_count = max(1, min(spec.target_count, max_businesses))
    return spec, usage
