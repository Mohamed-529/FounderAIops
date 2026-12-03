"""Bounded same-domain 2-page fetcher with deterministic HTML signal extraction."""
from __future__ import annotations

import hashlib
import re
from typing import Optional, Protocol

import httpx
from bs4 import BeautifulSoup

from founderops.config import Settings
from founderops.discovery.classifier import classify_candidate, extract_domain, normalize_url
from founderops.discovery.html_signals import extract_technical_signals
from founderops.models import DomainClassification, FetchedPage, SearchCandidate


def clean_visible_text(raw_html: str, max_chars: int) -> tuple[str, str]:
    """Extract page title and clean visible text AFTER raw HTML signal inspection."""
    soup = BeautifulSoup(raw_html or "", "html.parser")
    title = re.sub(r"\s+", " ", soup.title.get_text(" ", strip=True)).strip() if soup.title else ""
    for tag in soup(["script", "style", "noscript", "svg"]):
        tag.decompose()
    text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()[:max_chars]
    return title, text


class PageFetcher(Protocol):
    async def fetch_domain_pages(
        self,
        candidates: list[SearchCandidate],
        max_businesses: int,
        max_total_fetches: int,
        max_pages_per_domain: int,
        target_subpages: list[str] | None = None,
        extra_directory_domains: list[str] | None = None,
    ) -> tuple[list[FetchedPage], list[str]]: ...


class BoundedPageFetcher:
    """Respectful bounded HTTP fetcher: homepage + up to 1-2 high-signal subpages per real domain."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    async def _fetch_single(
        self,
        client: httpx.AsyncClient,
        url: str,
        page_role: str,
        target_subpages: list[str] | None = None,
        extra_directory_domains: list[str] | None = None,
    ) -> tuple[Optional[FetchedPage], Optional[str]]:
        try:
            response = await client.get(url)
            response.raise_for_status()
            content_type = response.headers.get("content-type", "").lower()
            if "text/html" not in content_type and "text/plain" not in content_type:
                return None, f"Skipped non-HTML/text content ({content_type}) at {url}"

            final_url = normalize_url(str(response.url)) or normalize_url(url)
            final_domain = extract_domain(final_url)

            # Guard against redirect into an aggregator/social platform
            cls, reason = classify_candidate(
                final_url,
                extra_blocked_domains=extra_directory_domains,
            )
            if cls != DomainClassification.REAL_BUSINESS:
                return None, f"Skipped redirected non-business destination {final_url}: {reason}"

            raw_html = response.text
            # CRITICAL ACCURACY UPGRADE: extract raw HTML signals BEFORE stripping tags!
            signals = extract_technical_signals(raw_html, final_url, target_subpages=target_subpages)
            title, text = clean_visible_text(raw_html, self._settings.max_page_chars)
            if not text and not signals.deterministic_facts:
                return None, f"Empty page content and no HTML signals at {final_url}"

            content_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
            page = FetchedPage(
                url=normalize_url(url) or url,
                final_url=final_url,
                domain=final_domain,
                page_role=page_role,
                title=title,
                text=text,
                status_code=response.status_code,
                content_hash=content_hash,
                technical_signals=signals,
            )
            return page, None
        except Exception as exc:
            return None, f"Fetch failed for {url} ({type(exc).__name__}): {exc}"

    async def fetch_domain_pages(
        self,
        candidates: list[SearchCandidate],
        max_businesses: int,
        max_total_fetches: int,
        max_pages_per_domain: int = 2,
        target_subpages: list[str] | None = None,
        extra_directory_domains: list[str] | None = None,
    ) -> tuple[list[FetchedPage], list[str]]:
        pages: list[FetchedPage] = []
        warnings: list[str] = []
        fetched_urls: set[str] = set()
        inspected_domains: list[str] = []
        total_attempts = 0

        hard_fetch_cap = min(max_total_fetches, self._settings.max_total_page_fetches)
        per_domain_cap = max(1, min(max_pages_per_domain, 3))

        async with httpx.AsyncClient(
            timeout=self._settings.fetch_timeout_seconds,
            follow_redirects=True,
            headers={"User-Agent": self._settings.user_agent},
        ) as client:
            for candidate in candidates:
                if len(inspected_domains) >= max_businesses or total_attempts >= hard_fetch_cap:
                    break
                if candidate.classification != DomainClassification.REAL_BUSINESS:
                    continue
                if candidate.normalized_url in fetched_urls:
                    continue

                total_attempts += 1
                fetched_urls.add(candidate.normalized_url)
                primary_page, warn = await self._fetch_single(
                    client,
                    candidate.normalized_url,
                    page_role="homepage",
                    target_subpages=target_subpages,
                    extra_directory_domains=extra_directory_domains,
                )
                if warn:
                    warnings.append(warn)
                if not primary_page:
                    continue

                pages.append(primary_page)
                fetched_urls.add(primary_page.final_url)
                inspected_domains.append(primary_page.domain)
                domain_pages_count = 1

                # Bounded same-domain 2-page inspection using mission-prioritized subpages
                for sub_url in primary_page.technical_signals.high_signal_subpages:
                    if domain_pages_count >= per_domain_cap or total_attempts >= hard_fetch_cap:
                        break
                    norm_sub = normalize_url(sub_url)
                    if not norm_sub or norm_sub in fetched_urls:
                        continue
                    if extract_domain(norm_sub) != primary_page.domain:
                        continue

                    total_attempts += 1
                    fetched_urls.add(norm_sub)
                    sub_page, sub_warn = await self._fetch_single(
                        client,
                        norm_sub,
                        page_role="subpage",
                        target_subpages=target_subpages,
                        extra_directory_domains=extra_directory_domains,
                    )
                    if sub_warn:
                        warnings.append(sub_warn)
                    if sub_page:
                        pages.append(sub_page)
                        fetched_urls.add(sub_page.final_url)
                        domain_pages_count += 1

        return pages, warnings
