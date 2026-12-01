"""Stage 4: Epistemic Evidence Verifier — separates facts, opportunities, unknowns & flags invalid_evidence."""
from __future__ import annotations

import re
from typing import Optional

from pydantic import BaseModel, Field

from founderops.discovery.classifier import normalize_url
from founderops.discovery.html_signals import merge_technical_signals
from founderops.llm import LLMClient, merge_token_usage
from founderops.models import (
    FetchedPage,
    InvalidEvidence,
    LeadEvaluation,
    MissionSpec,
    SearchCandidate,
    TokenUsage,
    VerifiedObservation,
)


class _LLMObservationCandidate(BaseModel):
    claim: str
    source_url: str
    evidence_quote: str
    published_at: Optional[str] = None


class _DomainEvidenceExtraction(BaseModel):
    business_name: str
    observations: list[_LLMObservationCandidate] = Field(default_factory=list)
    potential_opportunities: list[str] = Field(default_factory=list)
    unknowns: list[str] = Field(default_factory=list)
    contradictory_or_disqualification_cues: list[str] = Field(default_factory=list)
    rationale: str = ""


def _normalize_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "")).strip()


def build_deterministic_html_observations(pages: list[FetchedPage]) -> list[VerifiedObservation]:
    """Convert Python's deterministic HTML signal checks into 100%-factual VerifiedObservations."""
    observations: list[VerifiedObservation] = []
    seen_claims: set[tuple[str, str]] = set()
    for page in pages:
        for fact in page.technical_signals.deterministic_facts:
            key = (page.final_url, fact)
            if key in seen_claims:
                continue
            seen_claims.add(key)
            observations.append(
                VerifiedObservation(
                    claim=fact,
                    source_url=page.final_url,
                    evidence_quote=fact,
                    source_type="HTML_SIGNAL",
                    verified_by="PYTHON_HTML_INSPECTOR",
                )
            )
    return observations


def validate_llm_observations(
    raw_observations: list[_LLMObservationCandidate],
    pages: list[FetchedPage],
) -> tuple[list[VerifiedObservation], list[InvalidEvidence]]:
    """Strict code-verified provenance check: URL must match an inspected page & quote must appear verbatim."""
    page_by_norm_url: dict[str, FetchedPage] = {}
    for p in pages:
        page_by_norm_url[normalize_url(p.final_url)] = p
        page_by_norm_url[normalize_url(p.url)] = p

    verified: list[VerifiedObservation] = []
    invalid: list[InvalidEvidence] = []

    for obs in raw_observations:
        norm_url = normalize_url(obs.source_url)
        page = page_by_norm_url.get(norm_url)
        if not page:
            invalid.append(
                InvalidEvidence(
                    claim=obs.claim,
                    source_url=obs.source_url,
                    evidence_quote=obs.evidence_quote,
                    rejection_reason=(
                        f"Cited URL '{obs.source_url}' is not among inspected pages for this business."
                    ),
                )
            )
            continue

        clean_quote = _normalize_whitespace(obs.evidence_quote)
        if len(clean_quote) < 8:
            invalid.append(
                InvalidEvidence(
                    claim=obs.claim,
                    source_url=page.final_url,
                    evidence_quote=obs.evidence_quote,
                    rejection_reason="Evidence quote is empty or too short (< 8 chars) to verify.",
                )
            )
            continue

        normalized_page_text = _normalize_whitespace(page.text).lower()
        if clean_quote.lower() in normalized_page_text:
            verified.append(
                VerifiedObservation(
                    claim=obs.claim.strip(),
                    source_url=page.final_url,
                    evidence_quote=clean_quote,
                    source_type="PAGE_TEXT",
                    verified_by="VERBATIM_QUOTE_MATCH",
                    published_at=obs.published_at,
                )
            )
        else:
            invalid.append(
                InvalidEvidence(
                    claim=obs.claim,
                    source_url=page.final_url,
                    evidence_quote=obs.evidence_quote,
                    rejection_reason=(
                        f"Quote was not found verbatim in fetched page text of '{page.final_url}'."
                    ),
                )
            )

    return verified, invalid


async def verify_domain_evidence(
    domain: str,
    pages: list[FetchedPage],
    spec: MissionSpec,
    candidate: Optional[SearchCandidate],
    llm: LLMClient,
) -> tuple[LeadEvaluation, TokenUsage, list[str]]:
    """Run deterministic HTML evidence extraction + constrained LLM synthesis + verbatim provenance checks."""
    warnings: list[str] = []
    merged_signals = merge_technical_signals([p.technical_signals for p in pages])
    html_observations = build_deterministic_html_observations(pages)
    primary_page = pages[0]
    pages_inspected = [p.final_url for p in pages]

    # Build bounded context for the LLM across the 1-2 inspected pages of this single domain
    page_blocks = []
    for p in pages:
        page_blocks.append(
            f"--- PAGE ({p.page_role}) ---\n"
            f"URL: {p.final_url}\n"
            f"TITLE: {p.title}\n"
            f"DETERMINISTIC HTML SIGNALS: {p.technical_signals.model_dump_json()}\n"
            f"VISIBLE TEXT:\n{p.text[:6000]}"
        )
    context_blob = "\n\n".join(page_blocks)

    prompt = f"""
You are Stage 4 (Epistemic Evidence Verifier) of FounderOps AI.
Inspect ONLY the fetched pages below for business domain '{domain}'.

Founder Mission:
- Offer: {spec.product_offer}
- Target Business Type: {spec.target_business_type}
- Geography: {spec.geography}
- Ideal Signals: {spec.ideal_signals}
- Disqualification Signals: {spec.disqualification_signals}

STRICT ACCURACY RULES:
1. Extract the real business_name as displayed on the site.
2. In 'observations', include ONLY facts directly stated in VISIBLE TEXT, with:
   - source_url: EXACT URL from one of the PAGE blocks above
   - evidence_quote: EXACT VERBATIM substring copied character-for-character from VISIBLE TEXT (at least 12 characters). Never paraphrase inside evidence_quote!
3. Do NOT guess purchase intent, budget, internal pain, or staff frustration.
4. Put tentative inferences about how the founder's offer could help in 'potential_opportunities' (phrased tentatively).
5. Put missing information (e.g. booking workflow unverified, JS-rendered widget not visible, hiring status unknown) in 'unknowns'.
6. Put any factual evidence of existing automation/competitor tools or non-fit in 'contradictory_or_disqualification_cues'.

{context_blob}
"""
    usage = TokenUsage(measured=False)
    extraction: Optional[_DomainEvidenceExtraction] = None
    try:
        extraction, usage = await llm.generate_structured(prompt, _DomainEvidenceExtraction, temperature=0.1)
    except Exception as exc:
        warnings.append(f"Stage 4 LLM verification failed for {domain} ({type(exc).__name__}): {exc}")

    fallback_name = (
        (primary_page.title.split("|")[0].split("-")[0].strip() if primary_page.title else "")
        or (candidate.title.split("|")[0].split("-")[0].strip() if candidate and candidate.title else "")
        or domain
    )

    if extraction:
        text_verified, invalid_evidence = validate_llm_observations(extraction.observations, pages)
        business_name = extraction.business_name.strip() or fallback_name
        potential_opportunities = [o.strip() for o in extraction.potential_opportunities if o.strip()]
        unknowns = [u.strip() for u in extraction.unknowns if u.strip()]
        contradictory_cues = [c.strip() for c in extraction.contradictory_or_disqualification_cues if c.strip()]
        rationale = extraction.rationale.strip()
    else:
        text_verified, invalid_evidence = [], []
        business_name = fallback_name
        potential_opportunities = []
        unknowns = ["LLM text synthesis unavailable; only deterministic HTML signals were inspected."]
        contradictory_cues = []
        rationale = "Evaluated from deterministic HTML signals only because LLM verification stage failed."

    if merged_signals.js_shell_suspected:
        js_note = "Website appears JS-rendered; client-side widgets or booking forms may not be visible to static HTTP fetch."
        if js_note not in unknowns:
            unknowns.append(js_note)

    all_verified = html_observations + text_verified

    lead = LeadEvaluation(
        business_name=business_name,
        domain=domain,
        primary_url=primary_page.final_url,
        pages_inspected=pages_inspected,
        technical_signals=merged_signals,
        verified_observations=all_verified,
        invalid_evidence=invalid_evidence,
        potential_opportunities=potential_opportunities,
        unknowns=unknowns,
        disqualification_reasons=contradictory_cues,
        rationale=rationale,
    )
    return lead, usage, warnings


async def verify_all_domains(
    pages_by_domain: dict[str, list[FetchedPage]],
    spec: MissionSpec,
    candidates: list[SearchCandidate],
    llm: LLMClient,
) -> tuple[list[LeadEvaluation], TokenUsage, list[str]]:
    candidate_by_domain = {c.domain: c for c in candidates}
    leads: list[LeadEvaluation] = []
    usages: list[TokenUsage] = []
    warnings: list[str] = []

    for domain, pages in pages_by_domain.items():
        if not pages:
            continue
        lead, usage, domain_warnings = await verify_domain_evidence(
            domain=domain,
            pages=pages,
            spec=spec,
            candidate=candidate_by_domain.get(domain),
            llm=llm,
        )
        leads.append(lead)
        usages.append(usage)
        warnings.extend(domain_warnings)

    return leads, merge_token_usage(usages), warnings
