"""Strict separation of real business websites vs. aggregators, directories, social profiles, and listicles."""
from __future__ import annotations

import re
from urllib.parse import urlparse, urlunparse

from founderops.models import DomainClassification

AGGREGATOR_DOMAINS: set[str] = {
    "practo.com",
    "justdial.com",
    "sulekha.com",
    "lybrate.com",
    "medibuddy.in",
    "1mg.com",
    "tata1mg.com",
    "apollo247.com",
    "docprime.com",
    "clinicspots.com",
    "credihealth.com",
    "vaidam.com",
    "medifee.com",
    "hexahospital.com",
    "hexahealth.com",
    "pristyncare.com",
    "threebestrated.in",
    "threebestrated.com",
    "yelp.com",
    "yellowpages.com",
    "yellowpages.in",
    "indiamart.com",
    "tradeindia.com",
    "clutch.co",
    "goodfirms.co",
    "crunchbase.com",
    "ambitionbox.com",
    "glassdoor.com",
    "glassdoor.co.in",
    "naukri.com",
    "indeed.com",
    "indeed.co.in",
    "foundit.in",
    "shine.com",
    "internshala.com",
    "apna.co",
    "workindia.in",
    "simplyhired.co.in",
    "simplyhired.com",
    "monsterindia.com",
    "timesjobs.com",
    "freshersworld.com",
    "hirist.tech",
    "wellfound.com",
    "olx.in",
    "quikr.com",
    "mappls.com",
    "foursquare.com",
    "tripadvisor.com",
    "tripadvisor.in",
    "whatclinic.com",
    "doctor360.in",
    "sehat.com",
    "lazoi.com",
    "medindia.net",
    "nhp.gov.in",
    "myupchar.com",
    "skedoc.com",
    "docindia.org",
    "bajajfinservhealth.in",
    "kivihealth.com",
    "healthfrog.in",
    "mfine.co",
    "doctoriduniya.com",
    "medsurgeindia.com",
    "lyfboat.com",
    "bookmerilab.com",
}

SOCIAL_OR_GENERIC_DOMAINS: set[str] = {
    "facebook.com",
    "fb.com",
    "instagram.com",
    "linkedin.com",
    "youtube.com",
    "youtu.be",
    "twitter.com",
    "x.com",
    "reddit.com",
    "quora.com",
    "wikipedia.org",
    "medium.com",
    "substack.com",
    "pinterest.com",
    "tiktok.com",
    "whatsapp.com",
    "google.com",
    "goo.gl",
    "maps.google.com",
    "play.google.com",
    "apps.apple.com",
    "github.com",
}

LISTICLE_PATH_PATTERNS = re.compile(
    r"(^|/)(top-\d+|best-\d+|best-|top-|list-of-|directory|directories|listings|category|categories|blog|news|article|articles|wiki)(/|-|$)",
    re.IGNORECASE,
)

LISTICLE_TITLE_PATTERNS = re.compile(
    r"\b(top\s+\d+|best\s+\d+|\d+\s+best|list\s+of|directory\s+of|top\s+clinics|best\s+clinics\s+in|best\s+hospitals\s+in)\b",
    re.IGNORECASE,
)


def normalize_url(url: str) -> str:
    raw = (url or "").strip()
    if not raw:
        return ""
    try:
        parsed = urlparse(raw)
        if not parsed.scheme:
            parsed = urlparse("https://" + raw)
        scheme = parsed.scheme.lower()
        if scheme not in {"http", "https"}:
            return ""
        netloc = parsed.netloc.lower()
        path = parsed.path.rstrip("/") or "/"
        return urlunparse((scheme, netloc, path, "", "", ""))
    except Exception:
        return ""


def extract_domain(url: str) -> str:
    try:
        netloc = urlparse(url).netloc.lower()
        if ":" in netloc:
            netloc = netloc.split(":", 1)[0]
        return netloc.removeprefix("www.")
    except Exception:
        return ""


def _domain_matches(domain: str, domain_set: set[str]) -> bool:
    if not domain:
        return False
    if domain in domain_set:
        return True
    for blocked in domain_set:
        if domain.endswith("." + blocked):
            return True
    return False


def classify_candidate(
    url: str,
    title: str = "",
    snippet: str = "",
) -> tuple[DomainClassification, str]:
    """Classify a candidate URL so directories, social profiles, and listicles never pass as real targets."""
    normalized = normalize_url(url)
    domain = extract_domain(normalized)
    if not normalized or not domain:
        return DomainClassification.SOCIAL_OR_GENERIC, "Invalid or empty URL/domain."

    if _domain_matches(domain, AGGREGATOR_DOMAINS):
        return (
            DomainClassification.AGGREGATOR_OR_DIRECTORY,
            f"Domain '{domain}' is a known directory, aggregator, or job portal.",
        )

    if _domain_matches(domain, SOCIAL_OR_GENERIC_DOMAINS):
        return (
            DomainClassification.SOCIAL_OR_GENERIC,
            f"Domain '{domain}' is a social network, generic platform, or knowledge base.",
        )

    path = urlparse(normalized).path or "/"
    if LISTICLE_PATH_PATTERNS.search(path):
        return (
            DomainClassification.LISTICLE_OR_ARTICLE,
            f"URL path '{path}' matches directory/listicle/article pattern.",
        )

    if title and LISTICLE_TITLE_PATTERNS.search(title):
        return (
            DomainClassification.LISTICLE_OR_ARTICLE,
            f"Title '{title[:80]}' matches listicle/ranking article pattern.",
        )

    return DomainClassification.REAL_BUSINESS, f"Direct public domain '{domain}' passed business-site filter."
