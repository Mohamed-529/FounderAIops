import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Code2,
  ExternalLink,
  HelpCircle,
  MessageSquare,
  Phone,
  ShieldAlert,
  XOctagon,
} from "lucide-react";
import type { LeadEvaluation } from "../types";

interface Props {
  lead: LeadEvaluation;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (leadId: string) => void;
}

export function LeadCard({ lead, selectable, selected, onToggleSelect }: Props) {
  const sig = lead.technical_signals;

  const statusBadge =
    lead.qualification_status === "QUALIFIED"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : lead.qualification_status === "DISQUALIFIED"
        ? "bg-rose-50 text-rose-800 border-rose-200"
        : "bg-amber-50 text-amber-800 border-amber-200";

  const tierBadge =
    lead.priority_tier === "P1_IMMEDIATE"
      ? "bg-indigo-600 text-white"
      : lead.priority_tier === "P2_SECONDARY"
        ? "bg-slate-800 text-white"
        : lead.priority_tier === "DO_NOT_PURSUE"
          ? "bg-rose-100 text-rose-800"
          : "bg-slate-100 text-slate-700";

  return (
    <div
      className={`rounded-xl border bg-white p-4 shadow-xs transition ${
        selectable && selected ? "border-indigo-400 ring-1 ring-indigo-200" : "border-slate-200"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {selectable && onToggleSelect && (
            <input
              type="checkbox"
              checked={Boolean(selected)}
              onChange={() => onToggleSelect(lead.lead_id)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              aria-label={`Include ${lead.business_name} in outreach`}
            />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">{lead.business_name}</h3>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tierBadge}`}>
                {lead.priority_tier}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge}`}>
                {lead.qualification_status}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <a
                href={lead.primary_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
              >
                {lead.domain}
                <ExternalLink className="h-3 w-3" />
              </a>
              <span>·</span>
              <span>{lead.pages_inspected.length} page(s) inspected</span>
              <span>·</span>
              <span>Confidence: {lead.evidence_confidence}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Deterministic HTML Technical Signals Strip */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
            sig.has_whatsapp_widget
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-slate-200 bg-slate-50 text-slate-600"
          }`}
        >
          <MessageSquare className="h-3 w-3" />
          WhatsApp: {sig.has_whatsapp_widget ? "Detected" : "Not Found"}
        </span>

        <span
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
            sig.has_online_booking
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-slate-200 bg-slate-50 text-slate-600"
          }`}
        >
          <CalendarCheck className="h-3 w-3" />
          Online Booking: {sig.has_online_booking ? "Detected" : "Not Found"}
        </span>

        {sig.phone_only_booking_signal && (
          <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-800">
            <Phone className="h-3 w-3" />
            Phone-Only Signal ({sig.tel_links.length} tel: link)
          </span>
        )}

        {sig.js_shell_suspected && (
          <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800">
            <Code2 className="h-3 w-3" />
            JS-Rendered Shell Suspected
          </span>
        )}
      </div>

      {/* Pages Inspected */}
      {lead.pages_inspected.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
          <span className="font-medium text-slate-600">Inspected URLs:</span>
          {lead.pages_inspected.map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
              className="max-w-[260px] truncate rounded bg-slate-100 px-1.5 py-0.5 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
              title={url}
            >
              {url}
            </a>
          ))}
        </div>
      )}

      {/* Factual Disqualification Banner */}
      {lead.disqualification_reasons.length > 0 && (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50/80 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
            <XOctagon className="h-3.5 w-3.5" />
            Factual Disqualification / Contradictory Evidence
          </div>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-rose-900">
            {lead.disqualification_reasons.map((r, idx) => (
              <li key={idx}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Code-Verified Observations (Green Facts) */}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          Code-Verified Observations ({lead.verified_observations.length})
        </div>
        {lead.verified_observations.length === 0 ? (
          <p className="text-xs italic text-slate-500">No verified observations recorded.</p>
        ) : (
          <div className="space-y-2">
            {lead.verified_observations.map((obs, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-emerald-100 bg-emerald-50/40 p-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-medium text-slate-900">{obs.claim}</span>
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    {obs.verified_by}
                  </span>
                </div>
                {obs.source_type === "PAGE_TEXT" && (
                  <p className="mt-1 border-l-2 border-emerald-300 pl-2 text-[11px] italic text-slate-600">
                    &ldquo;{obs.evidence_quote}&rdquo;
                  </p>
                )}
                <a
                  href={obs.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:underline"
                >
                  {obs.source_url}
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Trapped Invalid Evidence (Provenance Rejection Transparency) */}
      {lead.invalid_evidence.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
            Flagged &amp; Rejected LLM Claims (`invalid_evidence`: {lead.invalid_evidence.length})
          </div>
          <ul className="mt-1.5 space-y-1.5 text-xs text-amber-950">
            {lead.invalid_evidence.map((inv, idx) => (
              <li key={idx} className="rounded bg-white/80 p-2 text-[11px]">
                <div className="font-medium line-through opacity-75">{inv.claim}</div>
                <div className="mt-0.5 text-amber-800">Reason: {inv.rejection_reason}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Opportunities & Honest Unknowns */}
      {(lead.potential_opportunities.length > 0 || lead.unknowns.length > 0) && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {lead.potential_opportunities.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                <AlertTriangle className="h-3 w-3 text-indigo-500" />
                Tentative Opportunities (Inferences)
              </div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] text-slate-700">
                {lead.potential_opportunities.map((op, i) => (
                  <li key={i}>{op}</li>
                ))}
              </ul>
            </div>
          )}
          {lead.unknowns.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                <HelpCircle className="h-3 w-3 text-slate-500" />
                Honest Unknowns
              </div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[11px] text-slate-600">
                {lead.unknowns.map((u, i) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
