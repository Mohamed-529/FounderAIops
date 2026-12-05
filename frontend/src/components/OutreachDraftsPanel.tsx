/**
 * 2-Pane Master-Detail Outreach Studio with Kinetic Verbatim Citation Highlighter Sweep.
 * Switching drafts animates a warm highlighter sweep over grounded phrases inside the email
 * and draws an animated emerald SVG connector spine into verified quote badges & source URLs.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Compass, Copy, ExternalLink, Link2, Mail, ShieldCheck } from "lucide-react";
import type { FounderProfile } from "../pages/OverviewPage";
import type { LeadEvaluation, OutreachDraft } from "../types";

interface Props {
  drafts: OutreachDraft[];
  leads?: LeadEvaluation[];
  founderProfile?: FounderProfile;
}

function formatCompactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    const combined = `${host}${path}`;
    return combined.length > 56 ? `${combined.slice(0, 53)}...` : combined;
  } catch {
    return url.length > 56 ? `${url.slice(0, 53)}...` : url;
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Extracts concrete grounded anchor phrases (tel:/emails/domain tokens/multi-word phrases)
 * from cited_facts & verified_observations that actually appear verbatim in the email body.
 */
function findGroundedHighlights(
  body: string,
  citedFacts: string[],
  lead?: LeadEvaluation
): string[] {
  const candidates: string[] = [];

  // 1. Concrete verified technical artifacts (emails, phones, WhatsApp links)
  if (lead) {
    for (const m of lead.technical_signals.mailto_links) {
      candidates.push(m.replace(/^mailto:/i, "").split("?")[0]);
    }
    for (const t of lead.technical_signals.tel_links) {
      candidates.push(t);
      candidates.push(t.replace(/^tel:/i, ""));
    }
    for (const obs of lead.verified_observations) {
      if (obs.evidence_quote && obs.evidence_quote.length >= 6 && obs.evidence_quote.length <= 64) {
        candidates.push(obs.evidence_quote.trim());
      }
    }
  }

  // 2. Quoted or distinctive multi-word phrases inside cited_facts
  for (const fact of citedFacts) {
    const quoted = fact.match(/"([^"]{5,55})"/g);
    if (quoted) {
      quoted.forEach((q) => candidates.push(q.replace(/"/g, "")));
    }
    // Extract 3-word and 2-word capitalized or specific runs that appear verbatim in body
    const clean = fact.replace(/[()]/g, " ");
    const tokens = clean.split(/\s+/).filter((t) => t.length >= 4);
    for (let i = 0; i < tokens.length - 1; i++) {
      const bi = `${tokens[i]} ${tokens[i + 1]}`.replace(/[.,;:]+$/, "");
      if (bi.length >= 10 && !/^(the |and |with |from |that |this |have |your )/i.test(bi)) {
        candidates.push(bi);
      }
    }
  }

  const lowerBody = body.toLowerCase();
  const matched: string[] = [];
  const seen = new Set<string>();

  for (const raw of candidates) {
    const clean = raw.trim();
    const key = clean.toLowerCase();
    if (clean.length < 5 || seen.has(key)) continue;
    if (lowerBody.includes(key)) {
      seen.add(key);
      matched.push(clean);
      if (matched.length >= 5) break;
    }
  }

  return matched;
}

function renderHighlightedEmailBody(
  text: string,
  highlights: string[],
  prefersReduced: boolean,
  focusedFactText: string | null
): ReactNode {
  if (highlights.length === 0) return text;

  const sorted = [...highlights].sort((a, b) => b.length - a.length);
  const regex = new RegExp(`(${sorted.map(escapeRegExp).join("|")})`, "gi");
  const parts = text.split(regex);

  let matchIndex = 0;
  return parts.map((part, idx) => {
    const isHit = sorted.some((h) => h.toLowerCase() === part.toLowerCase());
    if (!isHit) return <span key={idx}>{part}</span>;

    const hitOrder = matchIndex++;
    const isEmphasized =
      focusedFactText !== null &&
      focusedFactText.toLowerCase().includes(part.toLowerCase());

    return (
      <span
        key={idx}
        className="relative inline-block rounded px-0.5 font-medium text-[#0B0D12]"
      >
        <motion.span
          aria-hidden="true"
          initial={prefersReduced ? { scaleX: 1 } : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{
            duration: 0.48,
            delay: 0.1 + hitOrder * 0.09,
            ease: [0.22, 1, 0.36, 1],
          }}
          style={{ transformOrigin: "left" }}
          className={`pointer-events-none absolute inset-x-0 bottom-0.5 top-0.5 -z-0 rounded-sm transition-colors ${
            isEmphasized
              ? "bg-emerald-300/65 ring-1 ring-emerald-500/40"
              : "bg-amber-200/75"
          }`}
        />
        <span className="relative z-10">{part}</span>
      </span>
    );
  });
}

export function OutreachDraftsPanel({ drafts, leads = [], founderProfile }: Props) {
  const prefersReduced = useReducedMotion() ?? false;
  const [selectedLeadId, setSelectedLeadId] = useState<string>(drafts[0]?.lead_id || "");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [focusedFactIdx, setFocusedFactIdx] = useState<number | null>(null);

  useEffect(() => {
    if (drafts.length > 0 && !drafts.some((d) => d.lead_id === selectedLeadId)) {
      setSelectedLeadId(drafts[0].lead_id);
    }
  }, [drafts, selectedLeadId]);

  useEffect(() => {
    setFocusedFactIdx(null);
  }, [selectedLeadId]);

  const signature = [founderProfile?.name?.trim(), founderProfile?.productName?.trim()]
    .filter(Boolean)
    .join(" · ");

  const leadMap = useMemo(() => new Map(leads.map((l) => [l.lead_id, l])), [leads]);

  const handleCopy = async (draft: OutreachDraft) => {
    const signedBody = signature ? `${draft.body}\n\n— ${signature}` : draft.body;
    const text = `Subject: ${draft.subject}\n\n${signedBody}`;
    await navigator.clipboard.writeText(text);
    setCopiedId(draft.lead_id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  if (drafts.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E2E0D8] bg-white p-10 text-center text-xs text-[#5C5F6A]">
        No email drafts generated yet. Approve a strategy in Your Decision to open the Outreach Studio.
      </div>
    );
  }

  const activeDraft = drafts.find((d) => d.lead_id === selectedLeadId) || drafts[0];
  const activeLead = leadMap.get(activeDraft.lead_id);
  const sharedStrategy = drafts[0]?.strategy_applied;

  const fullBodyText = `${activeDraft.body}${signature ? `\n\n— ${signature}` : ""}`;
  const groundedHighlights = useMemo(
    () => findGroundedHighlights(fullBodyText, activeDraft.cited_facts, activeLead),
    [fullBodyText, activeDraft.cited_facts, activeLead]
  );

  const focusedFactText =
    focusedFactIdx !== null ? activeDraft.cited_facts[focusedFactIdx] ?? null : null;

  return (
    <div className="space-y-4">
      {/* Shared Applied Strategy Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E0D8] bg-white px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Compass className="h-4 w-4 shrink-0 text-amber-600" />
          <div className="min-w-0 text-xs text-[#111318]">
            <span className="font-mono-code text-[10px] font-semibold tracking-wider text-[#5C5F6A] uppercase">
              Active Positioning:{" "}
            </span>
            <span className="font-medium">{sharedStrategy}</span>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-900">
          Draft Only — Human Copy &amp; Send
        </span>
      </div>

      {/* 2-Pane Master-Detail Studio */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Master Pane: Ranked Prospect Rail */}
        <div className="space-y-2 lg:col-span-4">
          <div className="px-1 font-mono-code text-[10px] font-semibold tracking-wider text-[#5C5F6A] uppercase">
            Grounded Drafts ({drafts.length})
          </div>
          {drafts.map((draft, idx) => {
            const isSelected = draft.lead_id === activeDraft.lead_id;
            const meta = leadMap.get(draft.lead_id);
            const sig = meta?.technical_signals;

            return (
              <button
                key={draft.lead_id}
                type="button"
                onClick={() => setSelectedLeadId(draft.lead_id)}
                className={`cursor-glow w-full rounded-2xl border p-3.5 text-left transition ${
                  isSelected
                    ? "cursor-glow-dark border-[#0B0D12] bg-[#0B0D12] text-[#F6F5F1] shadow-sm"
                    : "border-[#E2E0D8] bg-white text-[#111318] hover:border-[#0B0D12]/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono-code text-[10px] font-semibold ${
                          isSelected ? "text-amber-400" : "text-[#8A8D96]"
                        }`}
                      >
                        0{idx + 1}
                      </span>
                      <span className="truncate font-display text-sm font-bold">
                        {draft.business_name}
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 truncate font-mono-code text-[11px] ${
                        isSelected ? "text-slate-400" : "text-[#5C5F6A]"
                      }`}
                    >
                      {draft.domain}
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      isSelected
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {draft.cited_urls.length} src
                  </span>
                </div>

                {/* Compact Verified Signal Pills */}
                {sig && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {sig.mailto_links.length > 0 && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          isSelected ? "bg-white/10 text-slate-200" : "bg-[#F6F5F1] text-[#5C5F6A]"
                        }`}
                      >
                        Email
                      </span>
                    )}
                    {sig.has_contact_or_inquiry_form && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          isSelected ? "bg-white/10 text-slate-200" : "bg-[#F6F5F1] text-[#5C5F6A]"
                        }`}
                      >
                        Inquiry Form
                      </span>
                    )}
                    {sig.has_whatsapp_widget && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          isSelected ? "bg-white/10 text-slate-200" : "bg-[#F6F5F1] text-[#5C5F6A]"
                        }`}
                      >
                        WhatsApp
                      </span>
                    )}
                    {sig.phone_only_booking_signal && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          isSelected ? "bg-amber-500/20 text-amber-300" : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        Phone Only
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Detail Pane: Spacious Editorial Email Reader with Citation Sweep */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeDraft.lead_id}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col justify-between rounded-2xl border border-[#E2E0D8] bg-white p-6 lg:col-span-8"
          >
            <div>
              {/* Reader Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E0D8] pb-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-[#5C5F6A]">
                    <Mail className="h-3.5 w-3.5 text-emerald-600" />
                    <span>First-Contact Draft for</span>
                    <span className="font-mono-code font-semibold text-[#111318]">
                      {activeDraft.domain}
                    </span>
                  </div>
                  <h3 className="font-display mt-1.5 text-lg font-bold leading-snug text-[#111318]">
                    {activeDraft.subject}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(activeDraft)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0B0D12] px-4 py-2 font-display text-xs font-semibold text-[#F6F5F1] transition hover:bg-amber-500 hover:text-[#0B0D12]"
                >
                  {copiedId === activeDraft.lead_id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied to Clipboard
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Draft
                    </>
                  )}
                </button>
              </div>

              {/* Spacious Email Body Paper with Animated Marker-Highlighter Sweep */}
              <div className="mt-5 rounded-2xl border border-[#E2E0D8] bg-[#FAF9F5] p-6">
                <div className="font-sans text-[13.5px] leading-[1.78] whitespace-pre-wrap break-words text-[#1F232C]">
                  {renderHighlightedEmailBody(
                    fullBodyText,
                    groundedHighlights,
                    prefersReduced,
                    focusedFactText
                  )}
                </div>
              </div>

              {/* Animated SVG Provenance Connector Spine -> Verified Quote Cards */}
              {activeDraft.cited_facts.length > 0 && (
                <div className="mt-1">
                  <div className="flex items-center gap-2 pl-6">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 28"
                      className="h-7 w-6 shrink-0 overflow-visible"
                    >
                      <motion.path
                        d="M 12 0 L 12 22 L 22 22"
                        fill="none"
                        stroke="#059669"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.45, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      />
                      <motion.circle
                        cx="12"
                        cy="2"
                        r="2.5"
                        fill="#D97706"
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.25, delay: 0.12 }}
                      />
                      <motion.circle
                        cx="22"
                        cy="22"
                        r="2.5"
                        fill="#059669"
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.25, delay: 0.52 }}
                      />
                    </svg>
                    <div className="flex items-center gap-1.5 font-mono-code text-[10px] font-semibold tracking-wider text-emerald-700 uppercase">
                      <Link2 className="h-3 w-3" />
                      <span>
                        Verbatim Citation Lock-In ({activeDraft.cited_facts.length} verified facts
                        linked to email)
                      </span>
                    </div>
                  </div>

                  <div className="mt-1.5 space-y-2 pl-4">
                    {activeDraft.cited_facts.map((fact, i) => {
                      const isFocused = focusedFactIdx === i;
                      const matchingObs = activeLead?.verified_observations.find(
                        (o) =>
                          o.claim.toLowerCase().includes(fact.slice(0, 24).toLowerCase()) ||
                          fact.toLowerCase().includes(o.claim.slice(0, 24).toLowerCase())
                      );
                      return (
                        <motion.button
                          key={`${activeDraft.lead_id}-fact-${i}`}
                          type="button"
                          onMouseEnter={() => setFocusedFactIdx(i)}
                          onMouseLeave={() => setFocusedFactIdx(null)}
                          onClick={() => setFocusedFactIdx((cur) => (cur === i ? null : i))}
                          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            duration: 0.3,
                            delay: 0.22 + i * 0.06,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className={`group relative flex w-full flex-col items-start overflow-hidden rounded-xl border px-3 py-2 text-left transition-colors ${
                            isFocused
                              ? "border-emerald-500 bg-emerald-50 text-emerald-950"
                              : "border-emerald-200/90 bg-emerald-50/55 text-emerald-950 hover:border-emerald-400"
                          }`}
                        >
                          {/* Brief marker sweep shimmer on reveal */}
                          {!prefersReduced && (
                            <motion.span
                              aria-hidden="true"
                              initial={{ scaleX: 0, opacity: 0.5 }}
                              animate={{ scaleX: 1, opacity: 0 }}
                              transition={{
                                duration: 0.65,
                                delay: 0.25 + i * 0.08,
                                ease: [0.22, 1, 0.36, 1],
                              }}
                              style={{ transformOrigin: "left" }}
                              className="pointer-events-none absolute inset-0 bg-amber-300/35"
                            />
                          )}
                          <div className="relative z-10 flex items-start gap-2 text-xs font-medium">
                            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span>{fact}</span>
                          </div>
                          {matchingObs?.evidence_quote && (
                            <div className="relative z-10 mt-1 pl-5 font-mono-code text-[10.5px] text-emerald-800/85">
                              Quote: &ldquo;{matchingObs.evidence_quote}&rdquo;
                            </div>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Clickable JetBrains Mono Source URLs */}
            <div className="mt-6 border-t border-[#E2E0D8] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-code text-[10px] font-semibold tracking-wider text-[#5C5F6A] uppercase">
                  Cited Source Pages ({activeDraft.cited_urls.length})
                </span>
                {activeLead && activeLead.technical_signals.mailto_links.length > 0 && (
                  <span className="font-mono-code text-[11px] font-medium text-emerald-800">
                    Direct contact:{" "}
                    {activeLead.technical_signals.mailto_links[0].replace(/^mailto:/, "")}
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {activeDraft.cited_urls.map((url) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    title={url}
                    className={`inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono-code text-[11px] transition ${
                      focusedFactIdx !== null
                        ? "border-emerald-400 bg-emerald-50/70 text-emerald-950"
                        : "border-[#E2E0D8] bg-[#F6F5F1] text-[#111318] hover:border-[#0B0D12] hover:bg-white"
                    }`}
                  >
                    <span className="truncate">{formatCompactUrl(url)}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-[#5C5F6A]" />
                  </a>
                ))}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
