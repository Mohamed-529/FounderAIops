"""Tests for deterministic HTML signal extraction and real-business vs. aggregator classification."""
from founderops.discovery.classifier import classify_candidate
from founderops.discovery.html_signals import extract_technical_signals, merge_technical_signals
from founderops.models import DomainClassification


def test_classifier_separates_aggregators_and_listicles_from_real_businesses():
    cls1, _ = classify_candidate("https://www.practo.com/chennai/clinics")
    assert cls1 == DomainClassification.AGGREGATOR_OR_DIRECTORY

    cls2, _ = classify_candidate("https://www.justdial.com/Chennai/Multi-Specialty-Clinics")
    assert cls2 == DomainClassification.AGGREGATOR_OR_DIRECTORY

    cls_myupchar, _ = classify_candidate(
        "https://www.myupchar.com/en/hospitals/chennai/omandurar-hospital-chennai-9412"
    )
    assert cls_myupchar == DomainClassification.AGGREGATOR_OR_DIRECTORY

    cls3, _ = classify_candidate(
        "https://chennaiblog.in/top-10-clinics-in-chennai",
        title="Top 10 Clinics in Chennai 2026",
    )
    assert cls3 == DomainClassification.LISTICLE_OR_ARTICLE

    cls4, _ = classify_candidate("https://www.linkedin.com/company/apollo-clinic")
    assert cls4 == DomainClassification.SOCIAL_OR_GENERIC

    cls5, _ = classify_candidate(
        "https://www.velacheryclinic.in/",
        title="Velachery Multi-Specialty Clinic — Chennai",
    )
    assert cls5 == DomainClassification.REAL_BUSINESS


def test_html_signals_detects_whatsapp_and_booking_iframe_before_text_stripping():
    raw_html = """
    <html>
      <head><title>Modern Care Clinic</title></head>
      <body>
        <h1>Modern Care Clinic Chennai</h1>
        <a href="https://wa.me/919840012345?text=Hi">Chat</a>
        <iframe src="https://calendly.com/moderncare/consult" title="Book Appointment"></iframe>
        <a href="/careers">Careers</a>
        <a href="/book-appointment">Book Now</a>
      </body>
    </html>
    """
    sig = extract_technical_signals(raw_html, "https://moderncareclinic.in/")
    assert sig.has_whatsapp_widget is True
    assert any("wa.me/919840012345" in u for u in sig.whatsapp_links)
    assert sig.has_online_booking is True
    assert any("calendly.com" in u for u in sig.booking_iframes)
    assert sig.phone_only_booking_signal is False
    assert "https://moderncareclinic.in/book-appointment" in sig.high_signal_subpages
    assert "https://moderncareclinic.in/careers" in sig.high_signal_subpages
    assert len(sig.deterministic_facts) >= 2


def test_html_signals_detects_phone_only_clinic_without_false_booking_positive():
    raw_html = """
    <html>
      <head><title>Adyar Family Clinic</title></head>
      <body>
        <h1>Adyar Family Multi-Specialty Clinic</h1>
        <p>Call reception to schedule your consultation.</p>
        <a href="tel:+914424419900">044-2441-9900</a>
        <form action="/newsletter">
          <input type="email" placeholder="Subscribe to newsletter" />
          <button type="submit">Subscribe</button>
        </form>
        <a href="/contact">Contact Us</a>
      </body>
    </html>
    """
    sig = extract_technical_signals(raw_html, "https://adyarfamilyclinic.in/")
    assert sig.has_whatsapp_widget is False
    assert sig.has_online_booking is False
    assert sig.booking_forms_detected is False
    assert sig.phone_only_booking_signal is True
    assert "tel:+914424419900" in sig.tel_links
    assert "https://adyarfamilyclinic.in/contact" in sig.high_signal_subpages


def test_html_signals_detects_js_shell_and_merges_two_pages():
    js_html = '<html><body><div id="root"></div><script src="/bundle.js"></script></body></html>'
    sig_js = extract_technical_signals(js_html, "https://spamedical.in/")
    assert sig_js.js_shell_suspected is True

    home_sig = extract_technical_signals(
        '<html><body><a href="tel:+914411112222">Call</a><p>Homepage text here for clinic.</p></body></html>',
        "https://clinic.in/",
    )
    sub_sig = extract_technical_signals(
        """
        <html><body>
          <form action="/appointment/submit">
            <input name="patient_name" placeholder="Patient Name" />
            <input type="date" name="preferred_date" />
            <select name="select_doctor"><option>Dr. Rao</option></select>
            <button>Book Appointment</button>
          </form>
        </body></html>
        """,
        "https://clinic.in/appointment",
    )
    merged = merge_technical_signals([home_sig, sub_sig])
    assert merged.booking_forms_detected is True
    assert merged.has_online_booking is True
    assert merged.phone_only_booking_signal is False
    assert "tel:+914411112222" in merged.tel_links
