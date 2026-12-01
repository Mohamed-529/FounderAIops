"""Tests for Stage 4 deterministic quote & URL provenance verification and invalid_evidence trapping."""
from founderops.models import FetchedPage, TechnicalSignals
from founderops.pipeline.verifier import _LLMObservationCandidate, validate_llm_observations


def test_provenance_accepts_verbatim_quote_and_traps_hallucinated_claims():
    page = FetchedPage(
        url="https://adyarclinic.in/",
        final_url="https://adyarclinic.in/",
        domain="adyarclinic.in",
        title="Adyar Multi-Specialty Clinic",
        text="Adyar Multi-Specialty Clinic offers cardiology, orthopedics, and pediatrics in Chennai. Call reception to book an appointment.",
        content_hash="abc123",
        technical_signals=TechnicalSignals(),
    )

    candidates = [
        _LLMObservationCandidate(
            claim="Clinic offers cardiology, orthopedics, and pediatrics.",
            source_url="https://adyarclinic.in/",
            evidence_quote="offers cardiology, orthopedics, and pediatrics in Chennai",
        ),
        _LLMObservationCandidate(
            claim="Clinic is losing 30% of calls due to overwhelmed receptionists.",
            source_url="https://adyarclinic.in/",
            evidence_quote="losing 30% of calls every week",
        ),
        _LLMObservationCandidate(
            claim="Clinic has 5 branches in Bengaluru.",
            source_url="https://fake-other-site.com/about",
            evidence_quote="offers cardiology, orthopedics",
        ),
    ]

    verified, invalid = validate_llm_observations(candidates, [page])
    assert len(verified) == 1
    assert verified[0].verified_by == "VERBATIM_QUOTE_MATCH"
    assert verified[0].source_url == "https://adyarclinic.in/"

    assert len(invalid) == 2
    reasons = " ".join(item.rejection_reason for item in invalid).lower()
    assert "not found verbatim" in reasons
    assert "not among inspected pages" in reasons
