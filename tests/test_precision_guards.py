"""Precision guard unit tests for the 3 bugs uncovered in RAW_JUDGE_DEMO_OUTPUTS.md."""
from __future__ import annotations

import asyncio
from typing import TypeVar

from pydantic import BaseModel

from founderops.discovery.classifier import classify_candidate
from founderops.models import (
    DomainClassification,
    FounderDecision,
    LeadEvaluation,
    MissionSpec,
    OfferCategory,
    PriorityTier,
    QualificationStatus,
    StrategicCheckpoint,
    TechnicalSignals,
    TokenUsage,
    TradeOffOption,
    VerifiedObservation,
)
from founderops.pipeline.executor import (
    _DraftOutput,
    detect_draft_signal_contradictions,
    generate_outreach_drafts,
)
from founderops.pipeline.qualifier import qualify_lead_deterministic

T = TypeVar("T", bound=BaseModel)


# ---------------------------------------------------------------------------
# Fix 1: Block Demo Hosting Subdomains & B2B Marketplace Portals
# ---------------------------------------------------------------------------

def test_blocks_demo_hosting_subdomains_and_b2b_marketplaces():
    demo_urls = [
        "https://cloude-kitchen.vercel.app/",
        "https://student-clinic-demo.netlify.app/book",
        "https://portfolio-mock.github.io/cloudkitchen",
        "https://test-backend-demo.onrender.com/",
    ]
    for url in demo_urls:
        cls, reason = classify_candidate(url)
        assert cls != DomainClassification.REAL_BUSINESS, f"Demo subdomain leaked: {url}"
        assert "demo hosting" in reason.lower()

    marketplace_urls = [
        "https://www.aajjo.com/coimbatore/industrial-machinery",
        "https://truso.co.in/products/cnc-machines",
        "https://www.tradeindia.com/manufacturers/machinery.html",
        "https://www.exportersindia.com/coimbatore/machinery/",
    ]
    for url in marketplace_urls:
        cls, _ = classify_candidate(url)
        assert cls == DomainClassification.AGGREGATOR_OR_DIRECTORY, f"Marketplace leaked: {url}"

    # Legitimate custom business domains must still pass
    cls_ok, _ = classify_candidate("https://www.mohlermachineworks.co.in/")
    assert cls_ok == DomainClassification.REAL_BUSINESS


# ---------------------------------------------------------------------------
# Fix 2: Enforce Qualification Consistency (Non-Empty disqualification_reasons -> DISQUALIFIED)
# ---------------------------------------------------------------------------

def test_non_empty_disqualification_reasons_forces_disqualified_across_all_categories():
    # Scenario A: Academic mock site in wrong geography (NON_SOFTWARE_B2B_OR_OPS)
    mock_site = LeadEvaluation(
        business_name="Cloud Kitchen",
        domain="example-demo.in",
        primary_url="https://example-demo.in/",
        pages_inspected=["https://example-demo.in/"],
        technical_signals=TechnicalSignals(
            mailto_links=["mailto:student@example-demo.in"],
            has_contact_or_inquiry_form=True,
        ),
        verified_observations=[
            VerifiedObservation(
                claim="Academic project located in Kolkata.",
                source_url="https://example-demo.in/",
                evidence_quote="Academic project located in Kolkata.",
                source_type="PAGE_TEXT",
                verified_by="VERBATIM_QUOTE_MATCH",
            )
        ],
        disqualification_reasons=[
            "Academic student mock project located in Kolkata rather than Bengaluru."
        ],
    )
    res_ops = qualify_lead_deterministic(mock_site, offer_category=OfferCategory.NON_SOFTWARE_B2B_OR_OPS)
    assert res_ops.qualification_status == QualificationStatus.DISQUALIFIED
    assert res_ops.priority_tier == PriorityTier.DO_NOT_PURSUE

    # Scenario B: Multi-vendor B2B marketplace (WEBSITE_OR_DIGITAL_UPGRADE)
    marketplace_lead = LeadEvaluation(
        business_name="Aajjo Marketplace",
        domain="example-b2b.in",
        primary_url="https://example-b2b.in/",
        pages_inspected=["https://example-b2b.in/"],
        technical_signals=TechnicalSignals(has_contact_or_inquiry_form=False),
        verified_observations=[
            VerifiedObservation(
                claim="Multi-vendor B2B directory connecting buyers and sellers.",
                source_url="https://example-b2b.in/",
                evidence_quote="Multi-vendor B2B directory",
                source_type="PAGE_TEXT",
                verified_by="VERBATIM_QUOTE_MATCH",
            )
        ],
        disqualification_reasons=["Multi-vendor B2B marketplace, not an industrial machinery manufacturer."],
    )
    res_web = qualify_lead_deterministic(
        marketplace_lead, offer_category=OfferCategory.WEBSITE_OR_DIGITAL_UPGRADE
    )
    assert res_web.qualification_status == QualificationStatus.DISQUALIFIED
    assert res_web.priority_tier == PriorityTier.DO_NOT_PURSUE

    # Scenario C: Wrong city (BOOKING_AUTOMATION)
    wrong_city = LeadEvaluation(
        business_name="Delhi Smile Clinic",
        domain="delhismile.in",
        primary_url="https://delhismile.in/",
        pages_inspected=["https://delhismile.in/"],
        technical_signals=TechnicalSignals(
            tel_links=["tel:+911122223333"],
            phone_only_booking_signal=True,
        ),
        disqualification_reasons=["Located in New Delhi, outside target geography Chennai."],
    )
    res_book = qualify_lead_deterministic(wrong_city, offer_category=OfferCategory.BOOKING_AUTOMATION)
    assert res_book.qualification_status == QualificationStatus.DISQUALIFIED
    assert res_book.priority_tier == PriorityTier.DO_NOT_PURSUE


# ---------------------------------------------------------------------------
# Fix 3: Prevent Strategy-Hook Contradictions in Stage 6 Drafts
# ---------------------------------------------------------------------------

def test_detect_draft_signal_contradictions_catches_false_whatsapp_claim():
    dr_rimo = LeadEvaluation(
        business_name="Dr. Rimo Multispeciality Dental Clinic",
        domain="drrimodentalclinic.com",
        primary_url="https://drrimodentalclinic.com/",
        pages_inspected=["https://drrimodentalclinic.com/"],
        technical_signals=TechnicalSignals(
            has_whatsapp_widget=False,
            has_online_booking=False,
            tel_links=["tel:+914424419900"],
            phone_only_booking_signal=True,
        ),
        verified_observations=[
            VerifiedObservation(
                claim="Offers root canal and dental implants in Chennai.",
                source_url="https://drrimodentalclinic.com/",
                evidence_quote="Offers root canal and dental implants in Chennai.",
                source_type="PAGE_TEXT",
                verified_by="VERBATIM_QUOTE_MATCH",
            )
        ],
        qualification_status=QualificationStatus.QUALIFIED,
    )

    bad_draft = (
        "Subject: Quick question on WhatsApp booking\n"
        "Hi Dr. Rimo team, Since you already maintain an active communication presence on WhatsApp, "
        "we can automate your reminders."
    )
    contradictions = detect_draft_signal_contradictions(bad_draft, dr_rimo)
    assert len(contradictions) == 1
    assert "has_whatsapp_widget=False" in contradictions[0]

    clean_draft = (
        "Subject: Quick idea for Dr. Rimo Multispeciality Dental Clinic\n"
        "Hi Dr. Rimo team, noticed you offer root canal and dental implants in Chennai with phone booking. "
        "Would adding optional WhatsApp appointment reminders be helpful?"
    )
    assert detect_draft_signal_contradictions(clean_draft, dr_rimo) == []


def test_executor_retries_and_fixes_whatsapp_hook_contradiction():
    class _RetryingStubLLM:
        def __init__(self) -> None:
            self.calls = 0

        async def generate_structured(self, prompt: str, schema: type[T], temperature: float = 0.1):
            self.calls += 1
            usage = TokenUsage(prompt_tokens=100, candidates_tokens=50, total_tokens=150, measured=True)
            if self.calls == 1:
                # First attempt falsely echoes the WhatsApp strategy hook
                return (
                    _DraftOutput(
                        subject="Automating your WhatsApp bookings",
                        body="Since you already maintain an active communication presence on WhatsApp, let's connect.",
                        cited_urls=["https://drrimodentalclinic.com/"],
                        cited_facts=["Root canal and dental implants in Chennai"],
                    ),
                    usage,
                )
            # Second attempt obeys the correction prompt
            assert "CORRECTION REQUIRED" in prompt
            return (
                _DraftOutput(
                    subject="Quick idea for Dr. Rimo Dental Clinic",
                    body=(
                        "Hi Dr. Rimo team, noticed on your site that you offer root canal and dental implants "
                        "in Chennai with phone booking. Open to exploring automated WhatsApp booking?"
                    ),
                    cited_urls=["https://drrimodentalclinic.com/"],
                    cited_facts=["Root canal and dental implants in Chennai"],
                ),
                usage,
            )

    dr_rimo = LeadEvaluation(
        business_name="Dr. Rimo Multispeciality Dental Clinic",
        domain="drrimodentalclinic.com",
        primary_url="https://drrimodentalclinic.com/",
        pages_inspected=["https://drrimodentalclinic.com/"],
        technical_signals=TechnicalSignals(
            has_whatsapp_widget=False,
            has_online_booking=False,
            tel_links=["tel:+914424419900"],
            phone_only_booking_signal=True,
        ),
        verified_observations=[
            VerifiedObservation(
                claim="Offers root canal and dental implants in Chennai.",
                source_url="https://drrimodentalclinic.com/",
                evidence_quote="Offers root canal and dental implants in Chennai.",
                source_type="PAGE_TEXT",
                verified_by="VERBATIM_QUOTE_MATCH",
            )
        ],
        qualification_status=QualificationStatus.QUALIFIED,
    )
    spec = MissionSpec(
        product_offer="WhatsApp appointment booking and reminder SaaS",
        offer_category=OfferCategory.BOOKING_AUTOMATION,
        target_business_type="dental clinics",
        geography="Chennai",
    )
    checkpoint = StrategicCheckpoint(
        summary="Mixed WhatsApp adoption across clinics.",
        observed_run_patterns=["1/3 clinic has WhatsApp widget."],
        options=[
            TradeOffOption(
                option_id="whatsapp_widget_hook",
                label="WhatsApp Automation Upgrade",
                positioning_angle="Upgrade clinics that already use WhatsApp into automated booking.",
                target_segment="Clinics with WhatsApp",
            )
        ],
        recommended_option_id="whatsapp_widget_hook",
    )
    decision = FounderDecision(selected_option_id="whatsapp_widget_hook")

    llm = _RetryingStubLLM()
    drafts, _, warnings = asyncio.run(generate_outreach_drafts([dr_rimo], spec, checkpoint, decision, llm))
    assert llm.calls == 2
    assert len(drafts) == 1
    assert "already maintain" not in drafts[0].body.lower()
    assert warnings == []
