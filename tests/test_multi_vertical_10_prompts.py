"""Regression suite for 3-way OfferCategory qualification across all 10 founder archetypes."""
from founderops.discovery.classifier import classify_candidate
from founderops.discovery.html_signals import extract_technical_signals
from founderops.models import (
    DomainClassification,
    LeadEvaluation,
    OfferCategory,
    PriorityTier,
    QualificationStatus,
    TechnicalSignals,
    VerifiedObservation,
)
from founderops.pipeline.qualifier import qualify_lead_deterministic


def _make_active_modern_site_lead(name: str, domain: str, page_fact: str) -> LeadEvaluation:
    """Simulates a real active business that has BOTH WhatsApp and online booking + email."""
    url = f"https://{domain}/"
    return LeadEvaluation(
        business_name=name,
        domain=domain,
        primary_url=url,
        pages_inspected=[url],
        technical_signals=TechnicalSignals(
            whatsapp_links=["https://wa.me/919840012345"],
            has_whatsapp_widget=True,
            booking_iframes=["https://calendly.com/demo/visit"],
            has_online_booking=True,
            has_contact_or_inquiry_form=True,
            mailto_links=[f"mailto:hello@{domain}"],
            tel_links=["tel:+914422223333"],
        ),
        verified_observations=[
            VerifiedObservation(
                claim=page_fact,
                source_url=url,
                evidence_quote=page_fact,
                source_type="PAGE_TEXT",
                verified_by="VERBATIM_QUOTE_MATCH",
            ),
            VerifiedObservation(
                claim=f"HTML inspection detected WhatsApp link on {url}",
                source_url=url,
                evidence_quote=f"HTML inspection detected WhatsApp link on {url}",
                source_type="HTML_SIGNAL",
                verified_by="PYTHON_HTML_INSPECTOR",
            ),
        ],
    )


def test_signal_flip_zero_false_disqualifications_on_coworking_salons_hospitals():
    # Prompt #3: Millet snacks -> Bengaluru coworking space WITH WhatsApp + Calendly tour booking
    coworking = _make_active_modern_site_lead(
        "Indiranagar WorkHub",
        "indiranagarworkhub.in",
        "24/7 coworking campus in Indiranagar, Bengaluru with 400+ desks and cafe pantry.",
    )
    res3 = qualify_lead_deterministic(coworking, offer_category=OfferCategory.NON_SOFTWARE_B2B_OR_OPS)
    assert res3.qualification_status == QualificationStatus.QUALIFIED
    assert res3.priority_tier == PriorityTier.P1_IMMEDIATE
    assert res3.disqualification_reasons == []

    # Prompt #6: Organic skincare wholesale -> Kochi luxury salon WITH WhatsApp + booking widget
    salon = _make_active_modern_site_lead(
        "Malabar Glow Luxury Salon",
        "malabarglowsalon.in",
        "Luxury organic skincare spa and hair studio in Panampilly Nagar, Kochi.",
    )
    res6 = qualify_lead_deterministic(salon, offer_category=OfferCategory.NON_SOFTWARE_B2B_OR_OPS)
    assert res6.qualification_status == QualificationStatus.QUALIFIED
    assert res6.priority_tier == PriorityTier.P1_IMMEDIATE
    assert res6.disqualification_reasons == []

    # Prompt #8: Security & housekeeping staffing -> Coimbatore hospital WITH WhatsApp + Practo booking
    hospital = _make_active_modern_site_lead(
        "Kovai Multi-Specialty Hospital",
        "kovaihospital.in",
        "250-bed multi-specialty hospital campus in Coimbatore.",
    )
    res8 = qualify_lead_deterministic(hospital, offer_category=OfferCategory.NON_SOFTWARE_B2B_OR_OPS)
    assert res8.qualification_status == QualificationStatus.QUALIFIED
    assert res8.priority_tier == PriorityTier.P1_IMMEDIATE
    assert res8.disqualification_reasons == []


def test_booking_automation_still_disqualifies_automated_dental_clinic_prompt_10():
    # Prompt #10: Dental AI booking & WhatsApp -> Pune dental clinic WITH WhatsApp + online booking
    dental_automated = _make_active_modern_site_lead(
        "SmileTech Dental Pune",
        "smiletechpune.in",
        "Multi-specialty dental clinic in Baner, Pune.",
    )
    res10 = qualify_lead_deterministic(dental_automated, offer_category=OfferCategory.BOOKING_AUTOMATION)
    assert res10.qualification_status == QualificationStatus.DISQUALIFIED
    assert res10.priority_tier == PriorityTier.DO_NOT_PURSUE
    assert res10.disqualification_reasons


def test_website_or_digital_upgrade_branch():
    # Static site with zero forms -> Top Priority for website upgrade
    outdated = LeadEvaluation(
        business_name="Old Craft Textiles",
        domain="oldcrafttextiles.in",
        primary_url="https://oldcrafttextiles.in/",
        pages_inspected=["https://oldcrafttextiles.in/"],
        technical_signals=TechnicalSignals(
            tel_links=["tel:+914212221111"],
            has_contact_or_inquiry_form=False,
            has_online_booking=False,
            has_ecommerce_or_portal=False,
        ),
        verified_observations=[
            VerifiedObservation(
                claim="Garment exporter in Tiruppur.",
                source_url="https://oldcrafttextiles.in/",
                evidence_quote="Garment exporter in Tiruppur",
                source_type="PAGE_TEXT",
                verified_by="VERBATIM_QUOTE_MATCH",
            )
        ],
    )
    res_up = qualify_lead_deterministic(outdated, offer_category=OfferCategory.WEBSITE_OR_DIGITAL_UPGRADE)
    assert res_up.qualification_status == QualificationStatus.QUALIFIED
    assert res_up.priority_tier == PriorityTier.P1_IMMEDIATE

    # Modern Shopify + online booking site -> Disqualified for basic website upgrade
    modern = LeadEvaluation(
        business_name="Modern D2C Brand",
        domain="modernd2c.in",
        primary_url="https://modernd2c.in/",
        pages_inspected=["https://modernd2c.in/"],
        technical_signals=TechnicalSignals(
            has_ecommerce_or_portal=True,
            has_online_booking=True,
        ),
    )
    res_mod = qualify_lead_deterministic(modern, offer_category=OfferCategory.WEBSITE_OR_DIGITAL_UPGRADE)
    assert res_mod.qualification_status == QualificationStatus.DISQUALIFIED
    assert res_mod.priority_tier == PriorityTier.DO_NOT_PURSUE


def test_dynamic_target_subpages_prioritization_for_colleges_warehouses_exporters():
    college_html = """
    <html><body>
      <a href="/book-auditorium">Book</a>
      <a href="/training-and-placements">Placements</a>
      <a href="/departments">Departments</a>
      <a href="/contact">Contact</a>
    </body></html>
    """
    sig_college = extract_technical_signals(
        college_html,
        "https://maduraicollege.edu.in/",
        target_subpages=["/placements", "/departments", "/contact"],
    )
    # '/training-and-placements' and '/departments' must outrank '/book-auditorium'
    assert sig_college.high_signal_subpages[0] == "https://maduraicollege.edu.in/training-and-placements"
    assert sig_college.high_signal_subpages[1] == "https://maduraicollege.edu.in/departments"

    warehouse_html = """
    <html><body>
      <a href="/blog/news">News</a>
      <a href="/facilities">Facilities</a>
      <a href="/clients">Clients</a>
      <form action="/quote">
        <input name="company" placeholder="Company Name" />
        <input name="email" placeholder="Work Email" />
        <textarea name="message" placeholder="Request a quote"></textarea>
        <button type="submit">Request Quote</button>
      </form>
    </body></html>
    """
    sig_wh = extract_technical_signals(
        warehouse_html,
        "https://sriperumbudurlogistics.in/",
        target_subpages=["/facilities", "/clients", "/contact"],
    )
    assert sig_wh.high_signal_subpages[0] == "https://sriperumbudurlogistics.in/facilities"
    assert sig_wh.has_contact_or_inquiry_form is True
    assert sig_wh.booking_forms_detected is False


def test_multi_vertical_directory_blocking_and_extra_domains():
    for url in [
        "https://www.swiggy.com/city/chennai/juice-shop",
        "https://www.zomato.com/chennai/restaurants",
        "https://collegedunia.com/arts/madurai-colleges",
        "https://www.shiksha.com/colleges/madurai",
        "https://myhq.in/coworking-spaces/bangalore",
        "https://www.exportersindia.com/tiruppur/textiles",
    ]:
        cls, _ = classify_candidate(url)
        assert cls == DomainClassification.AGGREGATOR_OR_DIRECTORY, f"Failed to block {url}"

    # Custom extra_blocked_domains from MissionSpec
    cls_custom, _ = classify_candidate(
        "https://www.customdirectory.in/list",
        extra_blocked_domains=["customdirectory.in"],
    )
    assert cls_custom == DomainClassification.AGGREGATOR_OR_DIRECTORY
