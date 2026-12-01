"""Stage 3: Signal Discovery Agent — bounded search + strict classifier + 2-page HTML inspection."""
from __future__ import annotations

from collections import defaultdict

from founderops.discovery.fetcher import PageFetcher
from founderops.discovery.search import SearchProvider
from founderops.models import FetchedPage, ResearchPlan, SearchCandidate


async def run_signal_discovery(
    plan: ResearchPlan,
    search_provider: SearchProvider,
    page_fetcher: PageFetcher,
    max_results_per_query: int,
) -> tuple[list[SearchCandidate], list[SearchCandidate], list[FetchedPage], dict[str, list[FetchedPage]], list[str]]:
    real_candidates, rejected_candidates, search_warnings = await search_provider.search_queries(
        queries=plan.search_queries,
        max_results_per_query=max_results_per_query,
    )

    fetched_pages, fetch_warnings = await page_fetcher.fetch_domain_pages(
        candidates=real_candidates,
        max_businesses=plan.max_businesses,
        max_total_fetches=plan.max_total_fetches,
        max_pages_per_domain=plan.max_pages_per_domain,
    )

    pages_by_domain: dict[str, list[FetchedPage]] = defaultdict(list)
    for page in fetched_pages:
        pages_by_domain[page.domain].append(page)

    warnings = search_warnings + fetch_warnings
    return real_candidates, rejected_candidates, fetched_pages, dict(pages_by_domain), warnings
