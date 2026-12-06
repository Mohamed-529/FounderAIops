"""Bounded live web search (Tavily primary when configured, DDGS fallback) + strict entity classification."""
from __future__ import annotations

import asyncio
import re
import time
from typing import Protocol

from founderops.config import Settings
from founderops.discovery.classifier import classify_candidate, extract_domain, normalize_url
from founderops.models import DomainClassification, SearchCandidate


class SearchProvider(Protocol):
    async def search_queries(
        self,
        queries: list[str],
        max_results_per_query: int,
        extra_directory_domains: list[str] | None = None,
    ) -> tuple[list[SearchCandidate], list[SearchCandidate], list[str]]: ...


def _search_tavily_sync(api_key: str, query: str, max_results: int) -> list[dict]:
    from tavily import TavilyClient

    client = TavilyClient(api_key=api_key)
    response = client.search(query=query, max_results=max_results)
    items = []
    for r in response.get("results", []):
        if r.get("url"):
            items.append(
                {
                    "title": str(r.get("title", "")),
                    "url": str(r.get("url", "")),
                    "snippet": str(r.get("content", "")),
                    "provider": "tavily",
                }
            )
    return items


def _search_ddgs_sync(query: str, max_results: int) -> list[dict]:
    try:
        from ddgs import DDGS
    except ImportError:
        from duckduckgo_search import DDGS  # type: ignore

    raw: list[dict] = []
    last_exc: Exception | None = None
    for idx, backend in enumerate(("google", "auto")):
        try:
            with DDGS() as ddgs:
                try:
                    raw = list(ddgs.text(query, max_results=max_results, backend=backend))
                except TypeError:
                    raw = list(ddgs.text(query, max_results=max_results))
            if raw:
                break
        except Exception as exc:
            last_exc = exc
            if idx == 0:
                time.sleep(0.3)
                continue
    if not raw and last_exc is not None:
        raise last_exc
    items = []
    for r in raw:
        url = str(r.get("href") or r.get("url") or "")
        if url:
            items.append(
                {
                    "title": str(r.get("title", "")),
                    "url": url,
                    "snippet": str(r.get("body", "")),
                    "provider": "ddgs",
                }
            )
    return items


_SEARCH_FILLER_WORDS = {
    "official",
    "website",
    "site",
    "enquiry",
    "inquiry",
    "contact",
    "amenities",
    "appointment",
    "booking",
    "cell",
}


def _simplify_query(query: str) -> str:
    """Drop trailing/filler qualifiers when an overly specific DDGS query returns zero hits."""
    if "site:" in query.lower():
        return ""
    tokens = [t for t in re.split(r"\s+", query.strip()) if t]
    if len(tokens) <= 3:
        return ""
    core = [t for t in tokens if t.lower().strip(",.;:") not in _SEARCH_FILLER_WORDS]
    simplified = " ".join(core[:5]).strip()
    if simplified and simplified.lower() != query.strip().lower() and len(core) >= 2:
        return simplified
    # Otherwise trim to first 4 tokens
    trimmed = " ".join(tokens[:4]).strip()
    return trimmed if trimmed.lower() != query.strip().lower() else ""


class LiveSearchService:
    """Bounded search executor that separates real business candidates from directories/listicles."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    async def search_queries(
        self,
        queries: list[str],
        max_results_per_query: int | None = None,
        extra_directory_domains: list[str] | None = None,
    ) -> tuple[list[SearchCandidate], list[SearchCandidate], list[str]]:
        limit = max_results_per_query or self._settings.max_results_per_query
        bounded_queries = queries[: self._settings.max_search_queries]

        real_candidates: list[SearchCandidate] = []
        rejected_candidates: list[SearchCandidate] = []
        warnings: list[str] = []

        seen_urls: set[str] = set()
        seen_real_domains: set[str] = set()

        for query in bounded_queries:
            raw_items: list[dict] = []

            if self._settings.tavily_api_key.strip():
                try:
                    raw_items = await asyncio.to_thread(
                        _search_tavily_sync,
                        self._settings.tavily_api_key.strip(),
                        query,
                        limit,
                    )
                except Exception as exc:
                    warnings.append(f"Tavily search failed for {query!r} ({type(exc).__name__}): {exc}")

            if not raw_items:
                ddgs_err: str | None = None
                try:
                    raw_items = await asyncio.to_thread(_search_ddgs_sync, query, limit)
                except Exception as exc:
                    ddgs_err = f"DDGS search failed for {query!r} ({type(exc).__name__}): {exc}"

                if not raw_items:
                    fallback_q = _simplify_query(query)
                    if fallback_q:
                        try:
                            raw_items = await asyncio.to_thread(_search_ddgs_sync, fallback_q, limit)
                        except Exception as exc2:
                            ddgs_err = (
                                f"DDGS search failed for {query!r} and simplified retry {fallback_q!r} "
                                f"({type(exc2).__name__}): {exc2}"
                            )
                if not raw_items and ddgs_err:
                    warnings.append(ddgs_err)

            for item in raw_items:
                norm = normalize_url(item["url"])
                if not norm or norm in seen_urls:
                    continue
                seen_urls.add(norm)

                domain = extract_domain(norm)
                classification, reason = classify_candidate(
                    url=norm,
                    title=item.get("title", ""),
                    snippet=item.get("snippet", ""),
                    extra_blocked_domains=extra_directory_domains,
                )
                candidate = SearchCandidate(
                    title=item.get("title", ""),
                    url=item["url"],
                    normalized_url=norm,
                    domain=domain,
                    snippet=item.get("snippet", ""),
                    query=query,
                    provider=item.get("provider", "unknown"),
                    classification=classification,
                    classification_reason=reason,
                )

                if classification == DomainClassification.REAL_BUSINESS:
                    if domain not in seen_real_domains:
                        seen_real_domains.add(domain)
                        real_candidates.append(candidate)
                else:
                    rejected_candidates.append(candidate)

            # Modest polite delay between live search queries
            await asyncio.sleep(0.4)

        return real_candidates, rejected_candidates, warnings
