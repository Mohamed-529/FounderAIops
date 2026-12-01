import { useState } from "react";
import { Check, Compass, Copy, ExternalLink, Mail, ShieldCheck } from "lucide-react";
import type { OutreachDraft } from "../types";

interface Props {
  drafts: OutreachDraft[];
}

function formatCompactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    const combined = `${host}${path}`;
    return combined.length > 42 ? `${combined.slice(0, 39)}...` : combined;
  } catch {
    return url.length > 42 ? `${url.slice(0, 39)}...` : url;
  }
}

export function OutreachDraftsPanel({ drafts }: Props) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (draft: OutreachDraft) => {
    const text = `Subject: ${draft.subject}\n\n${draft.body}`;
    await navigator.clipboard.writeText(text);
    setCopiedId(draft.lead_id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  if (drafts.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
        No outreach drafts generated yet (complete the Human Decision Checkpoint or select leads to generate drafts).
      </div>
    );
  }

  const sharedStrategy = drafts[0]?.strategy_applied;
  const gridCols =
    drafts.length === 1
      ? "grid-cols-1"
      : drafts.length === 2
        ? "grid-cols-1 lg:grid-cols-2"
        : "grid-cols-1 xl:grid-cols-3 md:grid-cols-2";

  return (
    <div className="space-y-4">
      {/* Header & Single Shared Strategy Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Mail className="h-4 w-4 text-indigo-600" />
            Stage 6: Evidence-Anchored Outreach Drafts ({drafts.length})
          </h2>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
            DRAFT ONLY — Human Copy &amp; Send
          </span>
        </div>

        {sharedStrategy && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2 text-xs text-indigo-950">
            <Compass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <div className="min-w-0">
              <span className="font-semibold text-indigo-800">Applied Checkpoint Strategy: </span>
              <span>{sharedStrategy}</span>
            </div>
          </div>
        )}
      </div>

      {/* Draft Cards */}
      <div className={`grid gap-4 ${gridCols}`}>
        {drafts.map((draft) => (
          <div
            key={draft.lead_id}
            className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-slate-900">{draft.business_name}</h3>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span className="truncate">{draft.domain}</span>
                    <span className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <ShieldCheck className="h-3 w-3 shrink-0" />
                      Verified
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(draft)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {copiedId === draft.lead_id ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                <div className="text-xs font-semibold leading-snug text-slate-900">
                  {draft.subject}
                </div>
                <pre className="mt-2.5 font-sans text-xs leading-relaxed whitespace-pre-wrap break-words text-slate-700">
                  {draft.body}
                </pre>
              </div>
            </div>

            <div className="mt-3 border-t border-slate-100 pt-3">
              <div className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                Cited Verified Sources ({draft.cited_urls.length})
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {draft.cited_urls.map((url) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    title={url}
                    className="inline-flex max-w-full items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-indigo-700 hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    <span className="truncate">{formatCompactUrl(url)}</span>
                    <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
