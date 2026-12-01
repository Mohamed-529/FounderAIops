import { useState } from "react";
import { Check, Copy, ExternalLink, Mail, ShieldCheck } from "lucide-react";
import type { OutreachDraft } from "../types";

interface Props {
  drafts: OutreachDraft[];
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
      <div className="rounded-xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
        No outreach drafts generated (either Monitor Only was chosen or no qualified leads were selected).
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Mail className="h-4 w-4 text-indigo-600" />
          Stage 6: Evidence-Anchored Outreach Drafts ({drafts.length})
        </h2>
        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
          DRAFT ONLY — Human Reviews, Copies &amp; Sends
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {drafts.map((draft) => (
          <div
            key={draft.lead_id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{draft.business_name}</h3>
                  <span className="text-[11px] text-slate-500">{draft.domain}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(draft)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {copiedId === draft.lead_id ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy Draft
                    </>
                  )}
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                  <ShieldCheck className="h-3 w-3" />
                  Provenance Verified
                </span>
                <span className="rounded bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-800">
                  Strategy: {draft.strategy_applied}
                </span>
              </div>

              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="text-xs font-semibold text-slate-900">
                  Subject: {draft.subject}
                </div>
                <pre className="mt-2 font-sans text-xs leading-relaxed whitespace-pre-wrap text-slate-700">
                  {draft.body}
                </pre>
              </div>
            </div>

            <div className="mt-3 border-t border-slate-100 pt-2.5">
              <div className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                Cited Verified Sources
              </div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {draft.cited_urls.map((url) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] text-indigo-700 hover:bg-indigo-50"
                  >
                    {url}
                    <ExternalLink className="h-2.5 w-2.5" />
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
