"""Stage 1: Goal Interpreter — converts raw founder input into a structured MissionSpec JSON."""
from __future__ import annotations

from founderops.llm import LLMClient
from founderops.models import MissionSpec, OfferCategory, TokenUsage


def _sanitize_subpages(paths: list[str], category: OfferCategory) -> list[str]:
    cleaned: list[str] = []
    for raw in paths:
        p = raw.strip().lower()
        if not p:
            continue
        if not p.startswith("/"):
            p = "/" + p
        if p not in cleaned:
            cleaned.append(p)
    if cleaned:
        return cleaned[:4]
    if category == OfferCategory.BOOKING_AUTOMATION:
        return ["/appointment", "/book", "/careers", "/contact"]
    return ["/contact", "/about", "/services", "/careers"]


async def interpret_mission(
    founder_input: str,
    max_businesses: int,
    llm: LLMClient,
) -> tuple[MissionSpec, TokenUsage]:
    prompt = f"""
You are Stage 1 (Goal Interpreter) of FounderOps AI, a multi-vertical Signal-to-Decision Engine.
Convert the founder's plain-language request into a structured MissionSpec JSON.

STRICT CLASSIFICATION RULE FOR `offer_category` (choose EXACTLY ONE):
1. "BOOKING_AUTOMATION":
   Use ONLY when the founder sells appointment booking software, AI receptionists, or WhatsApp booking/follow-up automation (e.g., dental/medical clinic booking bots, salon scheduling SaaS).
2. "WEBSITE_OR_DIGITAL_UPGRADE":
   Use ONLY when the founder sells website redesigns, SEO, digital marketing, or e-commerce/online portal builds to businesses with outdated websites.
3. "NON_SOFTWARE_B2B_OR_OPS":
   Use for ALL physical, operational, supply, wholesale, partnership, advisory, staffing, logistics, gifting, food, or training offers (e.g., eco-packaging supply, commercial cleaning/pest control AMC, millet snacks for coworking spaces, CA/GST export compliance, cold-chain trucks, organic skincare wholesale, corporate Diwali hampers, security/housekeeping staffing, college workshops).

ADDITIONAL FIELDS:
- target_count: {max_businesses} (between 1 and 8).
- product_offer: concise summary of what the founder builds or supplies.
- target_business_type: exact type of real public business/institution to discover.
- geography: city/region explicitly mentioned (or "unspecified" if none).
- ideal_signals: 3-5 verifiable public-web signals indicating fit for THIS specific offer.
- disqualification_signals: 2-4 verifiable public-web signals indicating non-fit for THIS specific offer.
  (IMPORTANT: For NON_SOFTWARE_B2B_OR_OPS, having WhatsApp or online booking is a POSITIVE active-business signal, NOT a disqualification!)
- target_subpages: 3-4 industry-relevant website paths to inspect first (e.g., ["/appointment", "/book", "/careers", "/contact"] for clinics; ["/placements", "/departments", "/contact", "/about"] for colleges; ["/facilities", "/services", "/clients", "/contact"] for warehouses; ["/products", "/export", "/about", "/contact"] for exporters).
- extra_directory_domains: 0-5 vertical-specific aggregator/directory domains to skip for this niche (e.g., ["swiggy.com", "zomato.com"] for food, ["collegedunia.com", "shiksha.com"] for colleges, ["myhq.in", "cofynd.com"] for coworking).
- outreach_goal: always draft-only, respectful, evidence-grounded first contact.

Founder Input:
{founder_input}
"""
    spec, usage = await llm.generate_structured(prompt, MissionSpec, temperature=0.1)
    spec.target_count = max(1, min(spec.target_count, max_businesses))
    spec.target_subpages = _sanitize_subpages(spec.target_subpages, spec.offer_category)
    spec.extra_directory_domains = [
        d.strip().lower() for d in spec.extra_directory_domains if d and d.strip()
    ][:8]
    return spec, usage
