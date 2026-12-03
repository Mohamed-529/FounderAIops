import { useState } from "react";
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  Globe,
  HelpCircle,
  Mail,
  MessageSquare,
  Phone,
  ShieldAlert,
  ShoppingBag,
  XOctagon,
} from "lucide-react";
import {
  formatPriorityTier,
  formatQualificationStatus,
  formatVerificationSource,
} from "../lib/labels";
import type { LeadEvaluation, OfferCategory } from "../types";

interface Props {
  lead: LeadEvaluation;
  offerCategory?: OfferCategory;
  defaultExpanded?: boolean;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (leadId: string) => void;
}

function detectVerifiedSubpageBadge(pages: string[]): string | null {
  const joined = pages.slice(1).join(" ").toLowerCase() || pages.join(" ").toLowerCase();
  if (joined.includes("placement")) return "Placement Page Verified";
  if (joined.includes("export")) return "Export Page Verified";
  if (joined.includes("facilit")) return "Facilities Page Verified";
  if (joined.includes("product") || joined.includes("catalog")) return "Products Page Verified";
  if (joined.includes("career") || joined.includes("hiring")) return "Careers Page Verified";
  if (joined.includes("department") || joined.includes("academic")) return "Departments Page Verified";
  if (joined.includes("service") || joined.includes("amenit")) return "Services Page Verified";
  if (joined.includes("contact") || joined.includes("enquir")) return "Contact Page Verified";
  return null;
}

function formatCompactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    const combined = `${host}${path}`;
    return combined.length > 52 ? `${combined.slice(0, 49)}...` : combined;
  } catch {
    return url.length > 52 ? `${url.slice(0, 49)}...` : url;
  }
}

export function LeadCard({
  lead,
  offerCategory = "NON_SOFTWARE_B2B_OR_OPS",
  defaultExpanded = false,
  selectable,
  selected,
  onToggleSelect,
}: Props) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const sig = lead.technical_signals;
  const subpageBadge = detectVerifiedSubpageBadge(lead.pages_inspected);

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

  const phoneCount = sig.tel_links.length;
  const isFactualDisqualification = lead.qualification_status === "DISQUALIFIED";

  return (
    <div
      className={`overflow-hidden rounded-2xl border bg-white transition ${
        selectable && selected ? "border-indigo-400 ring-1 ring-indigo-200" : "border-slate-200/80"
      }`}
    >
      {/* Executive Summary Row */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {selectable && onToggleSelect && (
              <input
                type="checkbox"
                checked={Boolean(selected)}
                onChange={() => onToggleSelect(lead.lead_id)}
                className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                aria-label={`Include ${lead.business_name} in outreach`}
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-sm font-bold text-slate-950">{lead.business_name}</h3>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${tierBadge}`}>
                  {formatPriorityTier(lead.priority_tier)}
                </span>
                <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusBadge}`}>
                  {formatQualificationStatus(lead.qualification_status)}
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                <a
                  href={lead.primary_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex max-w-full items-center gap-1 font-medium text-indigo-600 hover:underline"
                >
                  <span className="truncate">{lead.domain}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
                <span className="text-slate-300">·</span>
                <span>{lead.pages_inspected.length} page{lead.pages_inspected.length === 1 ? "" : "s"} checked</span>
                <span className="text-slate-300">·</span>
                <span className="font-medium text-emerald-700">
                  {lead.verified_observations.length} verified fact{lead.verified_observations.length === 1 ? "" : "s"}
                </span>
                {lead.invalid_evidence.length > 0 && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span className="font-medium text-amber-700">
                      {lead.invalid_evidence.length} unverified claim{lead.invalid_evidence.length === 1 ? "" : "s"} blocked
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            {expanded ? (
              <>
                Hide Details
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                View Proof
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>

        {/* Context-Aware Website & B2B Reachability Badges */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {offerCategory === "BOOKING_AUTOMATION" ? (
            <>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  sig.has_whatsapp_widget
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                <MessageSquare className="h-3 w-3 shrink-0" />
                WhatsApp Chat: {sig.has_whatsapp_widget ? "Active" : "Not Found"}
              </span>

              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  sig.has_online_booking
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                <CalendarCheck className="h-3 w-3 shrink-0" />
                Online Booking: {sig.has_online_booking ? "Active" : "Not Found"}
              </span>

              {sig.phone_only_booking_signal && (
                <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                  <Phone className="h-3 w-3 shrink-0" />
                  Phone Booking Only ({phoneCount} {phoneCount === 1 ? "number" : "numbers"})
                </span>
              )}

              {sig.mailto_links.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                  <Mail className="h-3 w-3 shrink-0" />
                  Direct Email Found
                </span>
              )}
            </>
          ) : offerCategory === "WEBSITE_OR_DIGITAL_UPGRADE" ? (
            <>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  sig.has_ecommerce_or_portal
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-indigo-200 bg-indigo-50 text-indigo-800"
                }`}
              >
                <ShoppingBag className="h-3 w-3 shrink-0" />
                {sig.has_ecommerce_or_portal ? "Portal / Store Live" : "No Store / Portal"}
              </span>

              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  sig.has_contact_or_inquiry_form
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-indigo-200 bg-indigo-50 text-indigo-800"
                }`}
              >
                <ClipboardCheck className="h-3 w-3 shrink-0" />
                {sig.has_contact_or_inquiry_form ? "Inquiry Form Active" : "No Inquiry Form"}
              </span>

              {sig.mailto_links.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                  <Mail className="h-3 w-3 shrink-0" />
                  Direct Email Found
                </span>
              )}
            </>
          ) : (
            <>
              {sig.mailto_links.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <Mail className="h-3 w-3 shrink-0" />
                  Direct Email Found ({sig.mailto_links.length})
                </span>
              )}

              {sig.has_contact_or_inquiry_form && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <ClipboardCheck className="h-3 w-3 shrink-0" />
                  B2B Inquiry Form
                </span>
              )}

              {sig.has_whatsapp_widget && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <MessageSquare className="h-3 w-3 shrink-0" />
                  Active WhatsApp
                </span>
              )}

              {phoneCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  <Phone className="h-3 w-3 shrink-0" />
                  Phone Listed ({phoneCount} {phoneCount === 1 ? "number" : "numbers"})
                </span>
              )}

              {subpageBadge && (
                <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                  <FileCheck2 className="h-3 w-3 shrink-0" />
                  {subpageBadge}
                </span>
              )}
            </>
          )}

          {sig.js_shell_suspected && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
              <Globe className="h-3 w-3 shrink-0" />
              Dynamic Site (Limited Preview)
            </span>
          )}
        </div>
      </div>

      {/* Expanded Proof Body */}
      {expanded && (
        <div className="space-y-4 border-t border-slate-100 bg-slate-50/40 p-4">
          {lead.pages_inspected.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-slate-600">Pages reviewed:</span>
              {lead.pages_inspected.map((url) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  title={url}
                  className="inline-flex max-w-full items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                >
                  <span className="truncate">{formatCompactUrl(url)}</span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                </a>
              ))}
            </div>
          )}

          {lead.disqualification_reasons.length > 0 && (
            <div
              className={`rounded-xl border p-3 ${
                isFactualDisqualification
                  ? "border-rose-200 bg-rose-50/80"
                  : "border-amber-200 bg-amber-50/70"
              }`}
            >
              <div
                className={`flex items-center gap-1.5 text-xs font-semibold ${
                  isFactualDisqualification ? "text-rose-800" : "text-amber-900"
                }`}
              >
                {isFactualDisqualification ? (
                  <>
                    <XOctagon className="h-3.5 w-3.5 shrink-0" />
                    Why This Business Was Skipped
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    Nuances to Double-Check Before Outreach
                  </>
                )}
              </div>
              <ul
                className={`mt-1.5 list-disc space-y-1 pl-4 text-xs break-words ${
                  isFactualDisqualification ? "text-rose-900" : "text-amber-950"
                }`}
              >
                {lead.disqualification_reasons.map((r, idx) => (
                  <li key={idx} className="break-words">
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Verified Facts */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              Verified Facts ({lead.verified_observations.length})
            </div>
            {lead.verified_observations.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-3 text-xs italic text-slate-500">
                No verified facts could be confirmed automatically from this website.
              </p>
            ) : (
              <div className="space-y-2">
                {lead.verified_observations.map((obs, idx) => (
                  <div
                    key={idx}
                    className="min-w-0 overflow-hidden rounded-xl border border-emerald-200/70 bg-white p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="min-w-0 flex-1 font-medium leading-relaxed text-slate-900 break-words [overflow-wrap:anywhere]">
                        {obs.claim}
                      </p>
                      <span className="shrink-0 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        {formatVerificationSource(obs.verified_by)}
                      </span>
                    </div>

                    {obs.source_type === "PAGE_TEXT" && (
                      <blockquote className="mt-2 border-l-2 border-emerald-300 pl-2.5 text-[11px] italic text-slate-600 break-words [overflow-wrap:anywhere]">
                        &ldquo;{obs.evidence_quote}&rdquo;
                      </blockquote>
                    )}

                    <a
                      href={obs.source_url}
                      target="_blank"
                      rel="noreferrer"
                      title={obs.source_url}
                      className="mt-2 inline-flex max-w-full items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
                    >
                      <span className="truncate">{formatCompactUrl(obs.source_url)}</span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Blocked Unverified Claims */}
          {lead.invalid_evidence.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                Blocked Unverified Claims ({lead.invalid_evidence.length})
              </div>
              <ul className="mt-2 space-y-1.5 text-[11px] text-amber-950">
                {lead.invalid_evidence.map((inv, idx) => (
                  <li key={idx} className="rounded-lg bg-white/90 p-2.5 break-words [overflow-wrap:anywhere]">
                    <div className="font-medium line-through opacity-75">{inv.claim}</div>
                    <div className="mt-0.5 text-amber-800">Why blocked: {inv.rejection_reason}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Opportunities & Unknowns */}
          {(lead.potential_opportunities.length > 0 || lead.unknowns.length > 0) && (
            <div className="grid gap-3 md:grid-cols-2">
              {lead.potential_opportunities.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
                    <AlertTriangle className="h-3.5 w-3.5 text-indigo-500" />
                    Possible Outreach Angles
                  </div>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-700">
                    {lead.potential_opportunities.map((op, i) => (
                      <li key={i} className="break-words">{op}</li>
                    ))}
                  </ul>
                </div>
              )}
              {lead.unknowns.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
                    <HelpCircle className="h-3.5 w-3.5 text-slate-500" />
                    What We Couldn&apos;t Confirm
                  </div>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600">
                    {lead.unknowns.map((u, i) => (
                      <li key={i} className="break-words">{u}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
