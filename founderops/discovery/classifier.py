"""Strict separation of real business websites vs. aggregators, directories, social profiles, and listicles."""
from __future__ import annotations

import ipaddress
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
    # Food, retail & dining aggregators
    "swiggy.com",
    "zomato.com",
    "magicpin.in",
    "eazydiner.com",
    "dineout.co.in",
    # Education & college directories
    "collegedunia.com",
    "shiksha.com",
    "careers360.com",
    "collegedekho.com",
    "getmyuni.com",
    "targetstudy.com",
    "zollege.in",
    # Coworking & real-estate aggregators
    "myhq.in",
    "cofynd.com",
    "qdesq.com",
    "coworker.com",
    "stylework.city",
    "99acres.com",
    "magicbricks.com",
    "housing.com",
    "nobroker.in",
    "commonfloor.com",
    "squareyards.com",
    "makaan.com",
    "proptiger.com",
    # B2B supplier, exporter & company directories
    "exportersindia.com",
    "aajjo.com",
    "truso.co.in",
    "alibaba.com",
    "globalsources.com",
    "zaubacorp.com",
    "tofler.in",
    "dnb.com",
    "tracxn.com",
    # Salon & local service marketplaces
    "urbancompany.com",
    "fresha.com",
    "booksy.com",
    "wedmegood.com",
    "weddingwire.in",
    "bark.com",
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

DEMO_HOSTING_DOMAINS: set[str] = {
    "vercel.app",
    "netlify.app",
    "github.io",
    "onrender.com",
    "herokuapp.com",
    "pages.dev",
    "web.app",
    "firebaseapp.com",
    "glitch.me",
    "replit.app",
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
        hostname = (urlparse(url).hostname or "").lower().strip(".")
        return hostname.removeprefix("www.")
    except Exception:
        return ""


def is_private_or_internal_host(host: str) -> bool:
    """Return True if host is loopback, private, link-local, metadata, or non-public."""
    cleaned = (host or "").strip().lower().strip("[]").rstrip(".")
    if not cleaned:
        return True
    if cleaned in {"localhost", "metadata.google.internal", "metadata"} or cleaned.endswith(
        (".localhost", ".local", ".internal", ".home.arpa")
    ):
        return True
    try:
        ip = ipaddress.ip_address(cleaned)
        return not ip.is_global
    except ValueError:
        pass
    # Single-label hostnames (no dot, e.g., 'redis', 'intranet') are non-public
    if "." not in cleaned:
        return True
    return False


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
    extra_blocked_domains: set[str] | list[str] | None = None,
) -> tuple[DomainClassification, str]:
    """Classify a candidate URL so directories, social profiles, and listicles never pass as real targets."""
    normalized = normalize_url(url)
    domain = extract_domain(normalized)
    if not normalized or not domain:
        return DomainClassification.SOCIAL_OR_GENERIC, "Invalid or empty URL/domain."

    if is_private_or_internal_host(domain):
        return (
            DomainClassification.SOCIAL_OR_GENERIC,
            f"Host '{domain}' is loopback, private, link-local, or non-public (SSRF guard).",
        )

    blocked_aggregators = AGGREGATOR_DOMAINS
    if extra_blocked_domains:
        extras = {
            d.strip().lower().removeprefix("https://").removeprefix("http://").removeprefix("www.").split("/")[0]
            for d in extra_blocked_domains
            if d and d.strip()
        }
        blocked_aggregators = AGGREGATOR_DOMAINS | extras

    if _domain_matches(domain, blocked_aggregators):
        return (
            DomainClassification.AGGREGATOR_OR_DIRECTORY,
            f"Domain '{domain}' is a known directory, aggregator, or job portal.",
        )

    if _domain_matches(domain, DEMO_HOSTING_DOMAINS):
        return (
            DomainClassification.SOCIAL_OR_GENERIC,
            f"Domain '{domain}' is a free/demo hosting subdomain, not a verified custom business domain.",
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
