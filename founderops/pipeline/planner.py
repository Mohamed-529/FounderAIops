"""Stage 2: Research Planner — generates targeted search queries and bounded tool plan."""
from __future__ import annotations

from pydantic import BaseModel, Field

from founderops.llm import LLMClient
from founderops.models import MissionSpec, ResearchPlan, TokenUsage


class _QueryPlanOutput(BaseModel):
    search_queries: list[str] = Field(default_factory=list)
    subpage_paths_to_check: list[str] = Field(default_factory=list)
    rationale: str = ""


async def build_research_plan(
    spec: MissionSpec,
    max_businesses: int,
    max_total_fetches: int,
    max_pages_per_domain: int,
    max_search_queries: int,
    llm: LLMClient,
) -> tuple[ResearchPlan, TokenUsage]:
    prompt = f"""
You are Stage 2 (Research Planner) of FounderOps AI.
Given the MissionSpec, generate 3 to {max_search_queries} high-precision web search queries designed to find
ACTUAL official websites of target businesses — NOT directories, aggregators, or "Top 10" listicles.

MissionSpec:
{spec.model_dump_json(indent=2)}

Rules:
- Target real official business websites in {spec.geography} matching {spec.target_business_type}.
- Tailor queries to the industry and offer category ({spec.offer_category.value}) so we find direct websites with contact, services, products, placements, facilities, or appointment pages as appropriate.
- Avoid words like "top 10", "best list", "justdial", "practo", "indiamart", "directory", "swiggy", "zomato", "shiksha".
- Return between 3 and {max_search_queries} concise queries.
- subpage_paths_to_check: return up to 4 high-signal same-domain paths matching {spec.target_subpages}.
"""
    raw_plan, usage = await llm.generate_structured(prompt, _QueryPlanOutput, temperature=0.1)
    queries = [q.strip() for q in raw_plan.search_queries if q.strip()][:max_search_queries]
    if not queries:
        queries = [
            f"{spec.target_business_type} {spec.geography} official website contact",
            f"{spec.target_business_type} {spec.geography} about services",
            f"{spec.target_business_type} {spec.geography} email phone",
        ][:max_search_queries]

    subpages = [p.strip() for p in (raw_plan.subpage_paths_to_check or spec.target_subpages) if p.strip()][:4]
    if not subpages:
        subpages = spec.target_subpages or ["/contact", "/about", "/services", "/careers"]

    plan = ResearchPlan(
        search_queries=queries,
        subpage_paths_to_check=subpages,
        max_businesses=max_businesses,
        max_total_fetches=max_total_fetches,
        max_pages_per_domain=max_pages_per_domain,
        rationale=raw_plan.rationale,
    )
    return plan, usage
