/**
 * 2-Pane Master-Detail Outreach Studio.
 * Replaces cramped 3-column text walls with a ranked prospect rail on the left and a spacious
 * editorial email reader with highlighted verbatim citation badges & 1-click Copy on the right.
 */
import { useEffect, useState } from "react";
import { Check, Compass, Copy, ExternalLink, Mail, ShieldCheck } from "lucide-react";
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

export function OutreachDraftsPanel({ drafts, leads = [], founderProfile }: Props) {
  const [selectedLeadId, setSelectedLeadId] = useState<string>(drafts[0]?.lead_id || "");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (drafts.length > 0 && !drafts.some((d) => d.lead_id === selectedLeadId)) {
      setSelectedLeadId(drafts[0].lead_id);
    }
  }, [drafts, selectedLeadId]);

  const signature = [founderProfile?.name?.trim(), founderProfile?.productName?.trim()]
    .filter(Boolean)
    .join(" · ");

  const leadMap = new Map(leads.map((l) => [l.lead_id, l]));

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
                className={`w-full rounded-2xl border p-3.5 text-left transition ${
                  isSelected
                    ? "border-[#0B0D12] bg-[#0B0D12] text-[#F6F5F1] shadow-sm"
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

        {/* Right Detail Pane: Spacious Editorial Email Reader */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E2E0D8] bg-white p-6 lg:col-span-8">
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

            {/* Spacious Email Body Paper */}
            <div className="mt-5 rounded-2xl border border-[#E2E0D8] bg-[#FAF9F5] p-6">
              <pre className="font-sans text-[13.5px] leading-[1.75] whitespace-pre-wrap break-words text-[#1F232C]">
                {activeDraft.body}
                {signature ? `\n\n— ${signature}` : ""}
              </pre>
            </div>

            {/* Highlighted Verbatim Citation Badges */}
            {activeDraft.cited_facts.length > 0 && (
              <div className="mt-5">
                <div className="font-mono-code text-[10px] font-semibold tracking-wider text-emerald-700 uppercase">
                  Verified Facts Grounding This Email ({activeDraft.cited_facts.length})
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {activeDraft.cited_facts.map((fact, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-emerald-950"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{fact}</span>
                    </span>
                  ))}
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
                  Direct contact: {activeLead.technical_signals.mailto_links[0].replace(/^mailto:/, "")}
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
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#E2E0D8] bg-[#F6F5F1] px-2.5 py-1 font-mono-code text-[11px] text-[#111318] transition hover:border-[#0B0D12] hover:bg-white"
                >
                  <span className="truncate">{formatCompactUrl(url)}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-[#5C5F6A]" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
