"""
FounderOps AI - Live Feasibility Experiment (CLI, no DB/UI)
Tests real search, bounded page fetches, evidence extraction, provenance validation,
a human strategy checkpoint, and evidence-grounded outreach drafting.

Setup:
  python -m venv .venv
  # Windows: .venv\Scripts\activate
  # macOS/Linux: source .venv/bin/activate
  pip install google-genai duckduckgo-search httpx beautifulsoup4 pydantic python-dotenv

.env:
  GEMINI_API_KEY=...
  # Optional:
  TAVILY_API_KEY=...

Run:
  python feasibility_experiment.py
"""
from __future__ import annotations

import os
import re
import sys
import json
import time
import hashlib
from datetime import datetime, timezone
from typing import Any, Optional
from urllib.parse import urlparse, urlunparse

import httpx
from bs4 import BeautifulSoup
from pydantic import BaseModel, Field, ValidationError
from dotenv import load_dotenv

load_dotenv()

MAX_SEARCH_RESULTS_PER_QUERY = 5
MAX_FETCHES = 12
MAX_PAGE_CHARS = 12_000
FETCH_TIMEOUT_SECONDS = 8
USER_AGENT = "FounderOpsFeasibilityBot/0.1 (research prototype; respectful bounded fetching)"
SEARCH_QUERIES = [
    "multi specialty clinic Chennai appointment booking",
    "clinic Chennai careers patient coordinator receptionist",
    "clinic Chennai WhatsApp appointment booking",
]
FOUNDER_REQUEST = (
    "I build custom AI booking and WhatsApp automation for multi-specialty clinics. "
    "Find 5 real clinics in Chennai that might be relevant prospects."
)

class SearchResult(BaseModel):
    title: str = ""
    url: str
    snippet: str = ""
    query: str = ""

class SourceRecord(BaseModel):
    url: str
    title: str = ""
    text: str
    fetched_at: str
    content_hash: str

class Observation(BaseModel):
    claim: str
    source_url: str
    evidence_quote: str
    published_at: Optional[str] = None
    observation_kind: str = "OBSERVATION"

class ProspectAnalysis(BaseModel):
    business_name: str
    observations: list[Observation] = Field(default_factory=list)
    potential_opportunities: list[str] = Field(default_factory=list)
    not_established: list[str] = Field(default_factory=list)
    evidence_confidence: str = "UNCERTAIN"
    signal_strength: str = "NONE"
    opportunity_fit: str = "PARTIAL_FIT"
    priority_tier: str = "P3_MONITOR"
    rationale: str = ""

class OutreachDraft(BaseModel):
    business_name: str
    subject: str
    body: str
    cited_observation_urls: list[str] = Field(default_factory=list)

def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def normalize_url(url: str) -> str:
    try:
        p = urlparse(url.strip())
        if not p.scheme:
            p = p._replace(scheme="https")
        # Normalize host/path, discard fragments and query strings for dedup.
        return urlunparse((p.scheme.lower(), p.netloc.lower(), p.path.rstrip("/") or "/", "", "", ""))
    except Exception:
        return url.strip()

def domain_of(url: str) -> str:
    try:
        return urlparse(url).netloc.lower().removeprefix("www.")
    except Exception:
        return ""

def clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()

def token_set(text: str) -> set[str]:
    # Lightweight, deterministic overlap check (not semantic source verification).
    return set(re.findall(r"[a-z0-9]{3,}", text.lower()))

def jaccard(a: str, b: str) -> float:
    ta, tb = token_set(a), token_set(b)
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / len(ta | tb)

def source_similarity_groups(sources: list[SourceRecord]) -> list[list[str]]:
    """Clusters highly overlapping pages/snippets; heuristic only."""
    groups: list[list[str]] = []
    used: set[str] = set()
    for src in sources:
        if src.url in used:
            continue
        group = [src.url]
        used.add(src.url)
        for other in sources:
            if other.url in used:
                continue
            if jaccard(src.text, other.text) >= 0.72:
                group.append(other.url)
                used.add(other.url)
        groups.append(group)
    return groups

def search_ddg(query: str) -> list[SearchResult]:
    from duckduckgo_search import DDGS
    with DDGS() as ddgs:
        raw = list(ddgs.text(query, max_results=MAX_SEARCH_RESULTS_PER_QUERY))
    return [
        SearchResult(
            title=str(r.get("title", "")),
            url=str(r.get("href") or r.get("url") or ""),
            snippet=str(r.get("body", "")),
            query=query,
        )
        for r in raw if (r.get("href") or r.get("url"))
    ]

def search_tavily(query: str) -> list[SearchResult]:
    key = os.getenv("TAVILY_API_KEY")
    if not key:
        return []
    from tavily import TavilyClient
    client = TavilyClient(api_key=key)
    response = client.search(query=query, max_results=MAX_SEARCH_RESULTS_PER_QUERY)
    return [
        SearchResult(
            title=str(r.get("title", "")),
            url=str(r.get("url", "")),
            snippet=str(r.get("content", "")),
            query=query,
        )
        for r in response.get("results", []) if r.get("url")
    ]

def run_searches() -> list[SearchResult]:
    collected: list[SearchResult] = []
    seen: set[str] = set()
    for query in SEARCH_QUERIES:
        results = []
        try:
            results = search_ddg(query)
            print(f"[SEARCH] DDG: {len(results)} results for {query!r}")
        except Exception as e:
            print(f"[SEARCH] DDG failed ({type(e).__name__}): {e}")
        if not results and os.getenv("TAVILY_API_KEY"):
            try:
                results = search_tavily(query)
                print(f"[SEARCH] Tavily fallback: {len(results)} results")
            except Exception as e:
                print(f"[SEARCH] Tavily failed ({type(e).__name__}): {e}")
        for result in results:
            normalized = normalize_url(result.url)
            if normalized and normalized not in seen:
                seen.add(normalized)
                result.url = normalized
                collected.append(result)
        time.sleep(1.0)  # modest pacing
    return collected

def fetch_page(url: str) -> Optional[SourceRecord]:
    try:
        with httpx.Client(
            timeout=FETCH_TIMEOUT_SECONDS,
            follow_redirects=True,
            headers={"User-Agent": USER_AGENT},
        ) as client:
            response = client.get(url)
            response.raise_for_status()
            content_type = response.headers.get("content-type", "").lower()
            if "text/html" not in content_type and "text/plain" not in content_type:
                print(f"[FETCH] Skip non-text content: {url}")
                return None
            soup = BeautifulSoup(response.text, "html.parser")
            for tag in soup(["script", "style", "noscript", "svg", "nav", "footer"]):
                tag.decompose()
            title = clean_text(soup.title.get_text(" ", strip=True)) if soup.title else ""
            text = clean_text(soup.get_text(" ", strip=True))[:MAX_PAGE_CHARS]
            if not text:
                return None
            return SourceRecord(
                url=normalize_url(str(response.url)),
                title=title,
                text=text,
                fetched_at=now_iso(),
                content_hash=hashlib.sha256(text.encode("utf-8")).hexdigest(),
            )
    except Exception as e:
        print(f"[FETCH] Failed {url} ({type(e).__name__}): {e}")
        return None

def gemini_json(prompt: str, schema: type[BaseModel]) -> Any:
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("GEMINI_API_KEY is missing in .env")
    from google import genai
    from google.genai import types
    client = genai.Client(api_key=key)
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=schema,
            temperature=0.1,
        ),
    )
    if not response.text:
        raise RuntimeError("Model returned empty response")
    return schema.model_validate_json(response.text)

def analyze_source(search_result: SearchResult, source: SourceRecord) -> Optional[ProspectAnalysis]:
    prompt = f"""
You are a cautious public-evidence analyst. Use ONLY this page text and its search snippet.
Do not infer purchase intent, budgets, dissatisfaction, or plans.
Return the business name and only observations supported by exact evidence excerpts.
An opportunity is an inference and must be phrased tentatively. Unsupported assertions go
in not_established. If weak/irrelevant, use NONE / P3_MONITOR or DO_NOT_PURSUE.
Allowed evidence_confidence: HIGH, MEDIUM, LOW, UNCERTAIN.
Allowed signal_strength: STRONG, MODERATE, WEAK, NONE.
Allowed opportunity_fit: HIGH_FIT, PARTIAL_FIT, POOR_FIT.
Allowed priority_tier: P1_IMMEDIATE, P2_SECONDARY, P3_MONITOR, DO_NOT_PURSUE.
Do not assign HIGH confidence just because text is lengthy. No numeric purchase probabilities.
For each observation, source_url must be this page's URL.
Source URL: {source.url}
Search title: {search_result.title}
Search snippet: {search_result.snippet}
Page text:
{source.text}
"""
    try:
        return gemini_json(prompt, ProspectAnalysis)
    except Exception as e:
        print(f"[VERIFY] LLM analysis failed for {source.url}: {type(e).__name__}: {e}")
        return None

def enforce_provenance(analysis: ProspectAnalysis, source: SourceRecord) -> tuple[ProspectAnalysis, list[str]]:
    """Reject claims with URLs outside collected sources or quotes absent from the source text."""
    warnings = []
    approved: list[Observation] = []
    source_url = normalize_url(source.url)
    text_lower = source.text.lower()
    for obs in analysis.observations:
        obs_url = normalize_url(obs.source_url)
        if obs_url != source_url:
            warnings.append(f"Rejected observation URL not matching fetched page: {obs.source_url}")
            continue
        quote = clean_text(obs.evidence_quote)
        # Conservative substring check; small quotes may be brittle due to formatting.
        if quote and quote.lower() in text_lower:
            obs.source_url = source_url
            approved.append(obs)
        else:
            warnings.append(f"Rejected quote not found verbatim in page text for {source_url}")
    analysis.observations = approved
    if not approved:
        analysis.evidence_confidence = "UNCERTAIN"
        analysis.signal_strength = "NONE"
        analysis.priority_tier = "P3_MONITOR"
    return analysis, warnings

def print_checkpoint(analyses: list[ProspectAnalysis], sources: list[SourceRecord]) -> str:
    print("\n" + "="*72)
    print("FOUNDER STRATEGIC CHECKPOINT")
    print("="*72)
    for i, a in enumerate(analyses, 1):
        print(f"\n{i}. {a.business_name} | Priority: {a.priority_tier} | Fit: {a.opportunity_fit}")
        print(f"   Confidence: {a.evidence_confidence} | Signal: {a.signal_strength}")
        for o in a.observations:
            print(f"   OBSERVATION: {o.claim}")
            print(f"   EVIDENCE: {o.evidence_quote[:240]}")
            print(f"   SOURCE: {o.source_url}")
        for op in a.potential_opportunities:
            print(f"   POSSIBLE OPPORTUNITY: {op}")
        for n in a.not_established:
            print(f"   NOT ESTABLISHED: {n}")
        if a.rationale:
            print(f"   RATIONALE: {a.rationale}")
    print("\nChoose your outreach strategy:")
    print("1) Practical/low-friction: offer a small workflow audit")
    print("2) Outcome-focused: emphasize reducing missed booking/follow-up work")
    print("3) Consultative: ask whether booking workflow is a current priority")
    print("4) Skip outreach; monitor only")
    while True:
        choice = input("Select 1-4: ").strip()
        if choice in {"1", "2", "3", "4"}:
            return choice

def draft_outreach(analysis: ProspectAnalysis, strategy: str) -> Optional[OutreachDraft]:
    if not analysis.observations or strategy == "4":
        return None
    strategy_text = {
        "1": "Practical/low-friction: offer a small workflow audit, not a hard sell.",
        "2": "Outcome-focused: discuss possible reductions in manual booking/follow-up burden, without claiming they have a problem.",
        "3": "Consultative: ask whether booking workflow is a priority; avoid assumptions.",
    }[strategy]
    evidence = [
        {"claim": o.claim, "quote": o.evidence_quote, "url": o.source_url}
        for o in analysis.observations
    ]
    prompt = f"""
Write a short, respectful, non-spammy first-contact email for {analysis.business_name}.
{strategy_text}
Only mention facts in this evidence list. Do not claim the business has a problem, budget,
buying intent, or needs our service. Do not pretend we visited or know them personally.
If evidence is weak, write a cautious question or say no outreach draft is warranted.
Return cited_observation_urls only from the evidence list.
Evidence: {json.dumps(evidence, ensure_ascii=False)}
"""
    try:
        draft = gemini_json(prompt, OutreachDraft)
        allowed = {normalize_url(o.source_url) for o in analysis.observations}
        draft.cited_observation_urls = [
            normalize_url(u) for u in draft.cited_observation_urls if normalize_url(u) in allowed
        ]
        # Validate mentions: draft must be traceable to this prospect's observed evidence.
        if not draft.cited_observation_urls:
            print(f"[DRAFT] No validated citations for {analysis.business_name}; draft suppressed.")
            return None
        return draft
    except Exception as e:
        print(f"[DRAFT] Failed: {type(e).__name__}: {e}")
        return None

def main() -> None:
    print("FounderOps AI | Live feasibility experiment |", now_iso())
    print("Mission:", FOUNDER_REQUEST)
    print("\n[1/6] Live search")
    search_results = run_searches()
    if not search_results:
        print("FAIL: no search results. Check provider/network availability.")
        sys.exit(2)
    print(f"Unique candidate URLs: {len(search_results)}")

    print("\n[2/6] Bounded live page fetching")
    sources: list[SourceRecord] = []
    fetch_map: dict[str, SearchResult] = {}
    for result in search_results[:MAX_FETCHES]:
        src = fetch_page(result.url)
        if src:
            sources.append(src)
            fetch_map[src.url] = result
            print(f"[FETCH] OK {src.url} ({len(src.text)} chars)")
    if not sources:
        print("FAIL: search succeeded but no pages were fetched.")
        sys.exit(3)

    print("\n[3/6] Evidence analysis + deterministic provenance checks")
    analyses: list[ProspectAnalysis] = []
    warnings: list[str] = []
    for src in sources:
        result = fetch_map.get(src.url) or SearchResult(url=src.url)
        analysis = analyze_source(result, src)
        if not analysis:
            continue
        analysis, warn = enforce_provenance(analysis, src)
        warnings.extend(warn)
        # Store only page-grounded analyses with at least one verified observation.
        if analysis.observations:
            analyses.append(analysis)
        else:
            print(f"[VERIFY] No supported observations: {src.url}")
    if not analyses:
        print("FAIL: no analyses passed quote and URL checks.")
        print("This is a meaningful failure; do not fabricate leads.")
        sys.exit(4)

    print("\n[4/6] Deterministic overlap / syndication heuristic")
    groups = source_similarity_groups(sources)
    print(f"Fetched pages grouped into {len(groups)} rough text-overlap groups (heuristic, not semantic proof).")
    for g in groups:
        if len(g) > 1:
            print("OVERLAP GROUP:")
            for u in g:
                print("  -", u)

    strategy = print_checkpoint(analyses, sources)

    print("\n[5/6] Strategy-dependent outreach generation")
    drafts: list[OutreachDraft] = []
    if strategy != "4":
        for a in analyses[:5]:
            draft = draft_outreach(a, strategy)
            if draft:
                drafts.append(draft)
                print("\n--- DRAFT ---")
                print("Business:", draft.business_name)
                print("Subject:", draft.subject)
                print(draft.body)
                print("Citations:", ", ".join(draft.cited_observation_urls))

    print("\n[6/6] Feasibility report")
    report = {
        "experiment_time": now_iso(),
        "mission": FOUNDER_REQUEST,
        "search_results": len(search_results),
        "pages_fetched": len(sources),
        "analyses_with_supported_observations": len(analyses),
        "outreach_drafts": len(drafts),
        "overlap_groups": groups,
        "warnings": warnings,
        "strategy_selected": strategy,
        "results": [a.model_dump() for a in analyses],
        "drafts": [d.model_dump() for d in drafts],
    }
    with open("founderops_feasibility_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"Report saved: founderops_feasibility_report.json")
    print(f"Warnings: {len(warnings)}")
    print("Experiment completed. This does NOT prove production reliability.")
    print("Review the report and manually verify a sample of every observation.")

if __name__ == "__main__":
    main()
