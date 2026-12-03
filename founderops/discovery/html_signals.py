"""Deterministic HTML technical signal extraction BEFORE soup.get_text().

Because WhatsApp widgets, booking iframes, booking/inquiry forms, tel:/mailto: links,
e-commerce stacks, and internal subpage links live in HTML attributes (which soup.get_text()
destroys), we inspect the raw HTML deterministically first so every technical observation is
100% factual across all founder verticals.
"""
from __future__ import annotations

import re
from urllib.parse import unquote, urljoin, urlparse

from bs4 import BeautifulSoup

from founderops.discovery.classifier import extract_domain, normalize_url
from founderops.models import TechnicalSignals

WHATSAPP_HREF_PATTERNS = (
    "wa.me/",
    "api.whatsapp.com",
    "chat.whatsapp.com",
    "web.whatsapp.com",
    "whatsapp://",
)

WHATSAPP_WIDGET_SCRIPT_PATTERNS = (
    "whatsapp",
    "wati.io",
    "interakt.shop",
    "aisensy",
    "gallabox",
    "delightchat",
    "getbutton.io",
    "elfsight",
    "join.chat",
    "joinchat",
    "chaty",
)

BOOKING_ENGINE_PATTERNS = (
    "calendly.com",
    "practo.com",
    "ekacare.com",
    "eka.care",
    "docplanner",
    "zocdoc.com",
    "acuityscheduling.com",
    "setmore.com",
    "simplybook",
    "appointy.com",
    "cal.com",
    "lybrate.com",
    "book-appointment",
    "book_appointment",
    "bookappointment",
    "schedule-appointment",
    "online-appointment",
    "online-booking",
    "eclinic",
    "medibuddy",
    "doctolib",
    "cliniko",
    "janeapp",
    "kareo",
    "simplepractice",
    "mindbodyonline",
)

BOOKING_FORM_KEYWORDS = re.compile(
    r"(book|appointment|schedule|consult|slot|visit\s*date|preferred\s*date|select\s*doctor|select\s*department|patient\s*name)",
    re.IGNORECASE,
)

INQUIRY_FORM_KEYWORDS = re.compile(
    r"(contact|enquir|inquir|quote|request|proposal|message|company|phone|mobile|bulk|wholesale|partner|demo|admission)",
    re.IGNORECASE,
)

ECOMMERCE_OR_PORTAL_PATTERNS = (
    "cdn.shopify.com",
    "myshopify.com",
    "woocommerce",
    "wp-content/plugins/woocommerce",
    "add-to-cart",
    "/checkout",
    "/cart",
    "razorpay.com",
    "checkout.stripe.com",
    "js.stripe.com",
    "magento",
    "bigcommerce",
)

DEFAULT_HIGH_SIGNAL_SUBPAGE_PRIORITIES: list[tuple[int, tuple[str, ...]]] = [
    (1, ("/appointment", "/book-appointment", "/book", "/booking", "/schedule", "/consult")),
    (2, ("/contact", "/contact-us", "/enquire", "/enquiry", "/inquiry", "/locations", "/branches")),
    (3, ("/careers", "/career", "/jobs", "/hiring", "/join-us")),
    (4, ("/products", "/services", "/facilities", "/placements", "/export", "/wholesale", "/clients", "/about")),
]


def _dedupe(items: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for item in items:
        if item and item not in seen:
            seen.add(item)
            out.append(item)
    return out


def _matches_any(value: str, patterns: tuple[str, ...]) -> bool:
    low = value.lower()
    return any(p in low for p in patterns)


def _form_blob(form_tag) -> tuple[str, bool, int]:
    action = str(form_tag.get("action") or "")
    form_id = str(form_tag.get("id") or "")
    form_cls = " ".join(form_tag.get("class") or [])
    header_blob = f"{action} {form_id} {form_cls}"

    input_blobs: list[str] = []
    has_date_or_time = False
    visible_input_count = 0
    for inp in form_tag.find_all(["input", "select", "textarea", "button"]):
        itype = str(inp.get("type") or "").lower()
        if itype not in {"hidden", "submit", "button", "reset"}:
            visible_input_count += 1
        if itype in {"date", "datetime-local", "time"}:
            has_date_or_time = True
        for attr in ("name", "id", "placeholder", "aria-label"):
            val = inp.get(attr)
            if val:
                input_blobs.append(str(val))
        txt = inp.get_text(" ", strip=True)
        if txt:
            input_blobs.append(txt)

    return header_blob + " " + " ".join(input_blobs), has_date_or_time, visible_input_count


def _is_booking_form(form_tag) -> bool:
    combined, has_date_or_time, _ = _form_blob(form_tag)
    if has_date_or_time and BOOKING_FORM_KEYWORDS.search(combined):
        return True
    matches = BOOKING_FORM_KEYWORDS.findall(combined)
    return len({m.lower().strip() for m in matches}) >= 2


def _is_contact_or_inquiry_form(form_tag) -> bool:
    combined, _, visible_inputs = _form_blob(form_tag)
    low = combined.lower()
    # Exclude plain search bars and single-field newsletter signups
    if visible_inputs < 2 and ("newsletter" in low or "subscribe" in low or "search" in low):
        return False
    if visible_inputs >= 2 and INQUIRY_FORM_KEYWORDS.search(combined):
        return True
    return len({m.lower().strip() for m in INQUIRY_FORM_KEYWORDS.findall(combined)}) >= 2


def _match_subpage_priority(path: str, target_subpages: list[str] | None) -> int | None:
    """Rank same-domain subpages, prioritizing MissionSpec.target_subpages first."""
    low_path = path.lower()
    if target_subpages:
        for idx, raw_target in enumerate(target_subpages):
            token = raw_target.strip().lower()
            if not token:
                continue
            if not token.startswith("/"):
                token = "/" + token
            # Match either exact prefix or keyword segment (e.g., '/placements' matches '/training-and-placements')
            bare = token.lstrip("/")
            if token in low_path or (len(bare) >= 4 and bare in low_path):
                return idx  # Priority 0..N-1 (higher than default priorities)

    for prio, keywords in DEFAULT_HIGH_SIGNAL_SUBPAGE_PRIORITIES:
        if any(kw in low_path for kw in keywords):
            return 10 + prio
    return None


def extract_technical_signals(
    raw_html: str,
    page_url: str,
    target_subpages: list[str] | None = None,
) -> TechnicalSignals:
    """Inspect raw HTML attributes deterministically before any tag stripping."""
    soup = BeautifulSoup(raw_html or "", "html.parser")
    page_domain = extract_domain(page_url)
    raw_low = (raw_html or "").lower()

    whatsapp_links: list[str] = []
    booking_iframes: list[str] = []
    booking_engine_links: list[str] = []
    booking_form_actions: list[str] = []
    tel_links: list[str] = []
    mailto_links: list[str] = []
    subpage_candidates: list[tuple[int, str]] = []
    has_whatsapp_widget = False
    has_ecommerce_or_portal = _matches_any(raw_low, ECOMMERCE_OR_PORTAL_PATTERNS)

    # 1. Inspect <a href=...>
    for a in soup.find_all("a", href=True):
        href = str(a.get("href") or "").strip()
        if not href or href.startswith("#") or href.lower().startswith("javascript:"):
            continue
        href_low = href.lower()

        if href_low.startswith("tel:"):
            cleaned = unquote(href[4:]).strip()
            if cleaned:
                tel_links.append(f"tel:{cleaned}")
            continue

        if href_low.startswith("mailto:"):
            cleaned = unquote(href[7:]).split("?")[0].strip()
            if cleaned:
                mailto_links.append(f"mailto:{cleaned}")
            continue

        resolved = urljoin(page_url, href)
        resolved_low = resolved.lower()

        if _matches_any(resolved_low, WHATSAPP_HREF_PATTERNS):
            whatsapp_links.append(resolved)
            has_whatsapp_widget = True

        if _matches_any(resolved_low, BOOKING_ENGINE_PATTERNS):
            booking_engine_links.append(resolved)

        # Same-domain high-signal subpages (mission-aware priority first)
        norm = normalize_url(resolved)
        if norm and extract_domain(norm) == page_domain:
            path = (urlparse(norm).path or "/").lower()
            if path not in {"", "/"} and norm != normalize_url(page_url):
                prio = _match_subpage_priority(path, target_subpages)
                if prio is not None:
                    subpage_candidates.append((prio, norm))

    # 2. Inspect <iframe src=...>
    for iframe in soup.find_all("iframe"):
        src = str(iframe.get("src") or iframe.get("data-src") or "").strip()
        if not src:
            continue
        resolved = urljoin(page_url, src)
        title = str(iframe.get("title") or "")
        if _matches_any(resolved, BOOKING_ENGINE_PATTERNS) or BOOKING_FORM_KEYWORDS.search(title):
            booking_iframes.append(resolved)

    # 3. Inspect <script src=...> and widget attributes for WhatsApp chat widgets
    for script in soup.find_all("script"):
        src = str(script.get("src") or "").lower()
        if src and _matches_any(src, WHATSAPP_WIDGET_SCRIPT_PATTERNS):
            has_whatsapp_widget = True
            whatsapp_links.append(urljoin(page_url, str(script.get("src"))))

    for el in soup.find_all(attrs={"class": True}):
        cls_text = " ".join(el.get("class") or []).lower()
        if any(k in cls_text for k in ("whatsapp-widget", "wa-widget", "joinchat", "floating-whatsapp", "ht-ctc")):
            has_whatsapp_widget = True

    # 4. Inspect <form> tags for booking forms AND general B2B contact/inquiry forms
    booking_forms_detected = False
    has_contact_or_inquiry_form = False
    for form in soup.find_all("form"):
        if _is_booking_form(form):
            booking_forms_detected = True
            has_contact_or_inquiry_form = True
            action = str(form.get("action") or "").strip()
            booking_form_actions.append(urljoin(page_url, action) if action else page_url)
        elif _is_contact_or_inquiry_form(form):
            has_contact_or_inquiry_form = True

    # 5. Detect likely JS-only SPA shells
    visible_soup = BeautifulSoup(raw_html or "", "html.parser")
    for tag in visible_soup(["script", "style", "noscript", "svg"]):
        tag.decompose()
    visible_len = len(re.sub(r"\s+", " ", visible_soup.get_text(" ", strip=True)))
    script_count = len(soup.find_all("script"))
    has_spa_root = bool(
        soup.find(id=re.compile(r"^(root|app|__next|__nuxt)$", re.IGNORECASE))
    )
    js_shell_suspected = visible_len < 220 and (has_spa_root or script_count >= 5)

    whatsapp_links = _dedupe(whatsapp_links)
    booking_iframes = _dedupe(booking_iframes)
    booking_engine_links = _dedupe(booking_engine_links)
    booking_form_actions = _dedupe(booking_form_actions)
    tel_links = _dedupe(tel_links)
    mailto_links = _dedupe(mailto_links)

    subpage_candidates.sort(key=lambda item: item[0])
    high_signal_subpages = _dedupe([url for _, url in subpage_candidates])[:6]

    has_online_booking = bool(booking_iframes or booking_engine_links or booking_forms_detected)
    phone_only_booking_signal = bool(tel_links) and not has_online_booking

    # Build 100% factual deterministic facts tied to this exact URL
    facts: list[str] = []
    if whatsapp_links:
        facts.append(f"HTML inspection detected WhatsApp link/widget on {page_url}: {whatsapp_links[0]}")
    elif has_whatsapp_widget:
        facts.append(f"HTML inspection detected an embedded WhatsApp widget class/script on {page_url}.")

    if booking_iframes:
        facts.append(f"HTML inspection detected an embedded booking iframe on {page_url}: {booking_iframes[0]}")
    if booking_engine_links:
        facts.append(f"HTML inspection detected external/online booking link on {page_url}: {booking_engine_links[0]}")
    if booking_forms_detected:
        facts.append(f"HTML inspection detected an interactive appointment/booking HTML form on {page_url}.")
    elif has_contact_or_inquiry_form:
        facts.append(f"HTML inspection detected an online contact/inquiry HTML form on {page_url}.")

    if mailto_links:
        facts.append(f"HTML inspection found direct email contact link(s) on {page_url}: {', '.join(mailto_links[:2])}")

    if phone_only_booking_signal:
        facts.append(
            f"HTML inspection found phone contact link(s) ({', '.join(tel_links[:2])}) on {page_url} "
            f"with no detected online booking form, iframe, or booking engine link."
        )
    elif tel_links:
        facts.append(f"HTML inspection found phone contact link(s) on {page_url}: {', '.join(tel_links[:2])}")

    if has_ecommerce_or_portal:
        facts.append(f"HTML inspection detected an active e-commerce/checkout or portal stack on {page_url}.")

    if js_shell_suspected:
        facts.append(
            f"Page {page_url} appears to be JS-rendered (only {visible_len} visible chars in static HTML); "
            f"client-side interactive widgets may not be visible to static HTTP fetch."
        )

    return TechnicalSignals(
        whatsapp_links=whatsapp_links,
        has_whatsapp_widget=has_whatsapp_widget,
        booking_iframes=booking_iframes,
        booking_engine_links=booking_engine_links,
        booking_forms_detected=booking_forms_detected,
        booking_form_actions=booking_form_actions,
        has_online_booking=has_online_booking,
        has_contact_or_inquiry_form=has_contact_or_inquiry_form,
        has_ecommerce_or_portal=has_ecommerce_or_portal,
        tel_links=tel_links,
        mailto_links=mailto_links,
        phone_only_booking_signal=phone_only_booking_signal,
        high_signal_subpages=high_signal_subpages,
        js_shell_suspected=js_shell_suspected,
        deterministic_facts=facts,
    )


def merge_technical_signals(signals_list: list[TechnicalSignals]) -> TechnicalSignals:
    """Merge deterministic HTML signals across all inspected pages (homepage + subpages) of one business."""
    if not signals_list:
        return TechnicalSignals()

    whatsapp_links = _dedupe([u for s in signals_list for u in s.whatsapp_links])
    has_whatsapp_widget = any(s.has_whatsapp_widget for s in signals_list) or bool(whatsapp_links)
    booking_iframes = _dedupe([u for s in signals_list for u in s.booking_iframes])
    booking_engine_links = _dedupe([u for s in signals_list for u in s.booking_engine_links])
    booking_forms_detected = any(s.booking_forms_detected for s in signals_list)
    booking_form_actions = _dedupe([u for s in signals_list for u in s.booking_form_actions])
    has_online_booking = bool(booking_iframes or booking_engine_links or booking_forms_detected)
    has_contact_or_inquiry_form = any(s.has_contact_or_inquiry_form for s in signals_list) or booking_forms_detected
    has_ecommerce_or_portal = any(s.has_ecommerce_or_portal for s in signals_list)
    tel_links = _dedupe([u for s in signals_list for u in s.tel_links])
    mailto_links = _dedupe([u for s in signals_list for u in s.mailto_links])
    phone_only_booking_signal = bool(tel_links) and not has_online_booking
    high_signal_subpages = _dedupe([u for s in signals_list for u in s.high_signal_subpages])
    js_shell_suspected = all(s.js_shell_suspected for s in signals_list)
    deterministic_facts = _dedupe([f for s in signals_list for f in s.deterministic_facts])

    return TechnicalSignals(
        whatsapp_links=whatsapp_links,
        has_whatsapp_widget=has_whatsapp_widget,
        booking_iframes=booking_iframes,
        booking_engine_links=booking_engine_links,
        booking_forms_detected=booking_forms_detected,
        booking_form_actions=booking_form_actions,
        has_online_booking=has_online_booking,
        has_contact_or_inquiry_form=has_contact_or_inquiry_form,
        has_ecommerce_or_portal=has_ecommerce_or_portal,
        tel_links=tel_links,
        mailto_links=mailto_links,
        phone_only_booking_signal=phone_only_booking_signal,
        high_signal_subpages=high_signal_subpages,
        js_shell_suspected=js_shell_suspected,
        deterministic_facts=deterministic_facts,
    )
