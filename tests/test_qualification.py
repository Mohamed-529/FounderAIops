"""Tests for Stage 5 honest adversarial qualification (DISQUALIFIED vs INSUFFICIENT_EVIDENCE vs QUALIFIED)."""
from founderops.models import (
    LeadEvaluation,
    PriorityTier,
    QualificationStatus,
    TechnicalSignals,
    VerifiedObservation,
)
from founderops.pipeline.qualifier import qualify_lead_deterministic


def test_whatsapp_plus_online_booking_causes_factual_disqualification():
    lead = LeadEvaluation(
        business_name="AutoMed Clinic",
        domain="automedclinic.in",
        primary_url="https://automedclinic.in/",
        pages_inspected=["https://automedclinic.in/"],
        technical_signals=TechnicalSignals(
            whatsapp_links=["https://wa.me/919840099999"],
            has_whatsapp_widget=True,
            booking_iframes=["https://practo.com/widget/automed"],
            has_online_booking=True,
        ),
    )
    result = qualify_lead_deterministic(lead)
    assert result.qualification_status == QualificationStatus.DISQUALIFIED
    assert result.priority_tier == PriorityTier.DO_NOT_PURSUE
    assert result.disqualification_reasons
    assert "wa.me/919840099999" in result.disqualification_reasons[0]


def test_missing_data_or_js_shell_is_insufficient_evidence_not_disqualified():
    lead = LeadEvaluation(
        business_name="Opaque SPA Clinic",
        domain="opaquespa.in",
        primary_url="https://opaquespa.in/",
        pages_inspected=["https://opaquespa.in/"],
        technical_signals=TechnicalSignals(js_shell_suspected=True),
        verified_observations=[
            VerifiedObservation(
                claim="Page https://opaquespa.in/ appears to be JS-rendered (only 42 visible chars in static HTML).",
                source_url="https://opaquespa.in/",
                evidence_quote="Page https://opaquespa.in/ appears to be JS-rendered",
                source_type="HTML_SIGNAL",
                verified_by="PYTHON_HTML_INSPECTOR",
            )
        ],
    )
    result = qualify_lead_deterministic(lead)
    assert result.qualification_status == QualificationStatus.INSUFFICIENT_EVIDENCE
    assert result.priority_tier == PriorityTier.P3_MONITOR
    assert result.disqualification_reasons == []


def test_phone_only_without_whatsapp_is_p1_qualified():
    lead = LeadEvaluation(
        business_name="Mylapore Care Clinic",
        domain="mylaporecare.in",
        primary_url="https://mylaporecare.in/",
        pages_inspected=["https://mylaporecare.in/"],
        technical_signals=TechnicalSignals(
            tel_links=["tel:+914424981122"],
            phone_only_booking_signal=True,
            has_online_booking=False,
            has_whatsapp_widget=False,
        ),
        verified_observations=[
            VerifiedObservation(
                claim="Phone link detected with no online booking widget.",
                source_url="https://mylaporecare.in/",
                evidence_quote="Phone link detected with no online booking widget.",
                source_type="HTML_SIGNAL",
                verified_by="PYTHON_HTML_INSPECTOR",
            ),
            VerifiedObservation(
                claim="Multi-specialty clinic in Mylapore, Chennai.",
                source_url="https://mylaporecare.in/",
                evidence_quote="Multi-specialty clinic in Mylapore, Chennai",
                source_type="PAGE_TEXT",
                verified_by="VERBATIM_QUOTE_MATCH",
            ),
        ],
    )
    result = qualify_lead_deterministic(lead)
    assert result.qualification_status == QualificationStatus.QUALIFIED
    assert result.priority_tier == PriorityTier.P1_IMMEDIATE
    assert result.opportunity_fit == "HIGH_FIT"
