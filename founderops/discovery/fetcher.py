"""Bounded same-domain 2-page fetcher with SSRF guards, body-size cap, and deterministic HTML signal extraction."""
from __future__ import annotations

import asyncio
import hashlib
import ipaddress
import re
import socket
from typing import Optional, Protocol
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup

from founderops.config import Settings
from founderops.discovery.classifier import (
    classify_candidate,
    extract_domain,
    is_private_or_internal_host,
    normalize_url,
)
from founderops.discovery.html_signals import extract_technical_signals
from founderops.models import DomainClassification, FetchedPage, SearchCandidate

MAX_HTML_BYTES = 2_000_000  # 2 MB hard cap per page to prevent OOM
MAX_REDIRECT_HOPS = 5


def clean_visible_text(raw_html: str, max_chars: int) -> tuple[str, str]:
    """Extract page title and clean visible text AFTER raw HTML signal inspection."""
    soup = BeautifulSoup(raw_html or "", "html.parser")
    title = re.sub(r"\s+", " ", soup.title.get_text(" ", strip=True)).strip() if soup.title else ""
    for tag in soup(["script", "style", "noscript", "svg"]):
        tag.decompose()
    text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()[:max_chars]
    return title, text


def _resolve_and_check_public_sync(url: str) -> tuple[bool, str]:
    """Verify scheme, hostname, and resolved DNS IPs are all globally routable public addresses."""
    parsed = urlparse(url)
    if parsed.scheme.lower() not in {"http", "https"}:
        return False, f"Blocked unsupported URL scheme '{parsed.scheme}'."
    host = (parsed.hostname or "").strip()
    if is_private_or_internal_host(host):
        return False, f"Blocked non-public/internal host '{host}' (SSRF guard)."
    try:
        infos = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
    except OSError as exc:
        return False, f"DNS resolution failed for '{host}': {exc}"
    if not infos:
        return False, f"No DNS records resolved for '{host}'."
    for info in infos:
        ip_str = info[4][0]
        try:
            ip_obj = ipaddress.ip_address(ip_str)
            if not ip_obj.is_global:
                return False, f"Blocked host '{host}' resolving to non-public IP {ip_str} (SSRF guard)."
        except ValueError:
            return False, f"Blocked invalid resolved IP '{ip_str}' for '{host}'."
    return True, ""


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
            current_url = url
            for _hop in range(MAX_REDIRECT_HOPS + 1):
                safe, reason = await asyncio.to_thread(_resolve_and_check_public_sync, current_url)
                if not safe:
                    return None, f"Skipped {current_url}: {reason}"

                async with client.stream("GET", current_url) as response:
                    if response.is_redirect:
                        loc = response.headers.get("location")
                        if not loc:
                            return None, f"Redirect without Location header at {current_url}"
                        current_url = urljoin(current_url, loc)
                        continue

                    response.raise_for_status()
                    content_type = response.headers.get("content-type", "").lower()
                    if "text/html" not in content_type and "text/plain" not in content_type:
                        return None, f"Skipped non-HTML/text content ({content_type}) at {current_url}"

                    final_url = normalize_url(str(response.url)) or normalize_url(current_url)
                    final_domain = extract_domain(final_url)

                    # Guard against redirect into an aggregator/social/internal platform
                    cls, cls_reason = classify_candidate(
                        final_url,
                        extra_blocked_domains=extra_directory_domains,
                    )
                    if cls != DomainClassification.REAL_BUSINESS:
                        return None, f"Skipped redirected non-business destination {final_url}: {cls_reason}"

                    # Stream up to MAX_HTML_BYTES so huge bodies cannot OOM the worker
                    chunks: list[bytes] = []
                    total_bytes = 0
                    async for chunk in response.aiter_bytes():
                        remaining = MAX_HTML_BYTES - total_bytes
                        if remaining <= 0:
                            break
                        chunks.append(chunk[:remaining])
                        total_bytes += min(len(chunk), remaining)

                    encoding = response.encoding or "utf-8"
                    raw_html = b"".join(chunks).decode(encoding, errors="replace")

                    # CRITICAL ACCURACY UPGRADE: extract raw HTML signals BEFORE stripping tags!
                    signals = extract_technical_signals(
                        raw_html, final_url, target_subpages=target_subpages
                    )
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

            return None, f"Exceeded max redirect hops ({MAX_REDIRECT_HOPS}) for {url}"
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
            follow_redirects=False,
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
