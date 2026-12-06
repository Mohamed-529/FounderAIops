import { useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Radar,
  ShieldBan,
  SlidersHorizontal,
} from "lucide-react";
import { api } from "../api";
import { formatClassification } from "../lib/labels";
import type { LiveProbeResponse } from "../types";
import { LeadCard } from "./LeadCard";
import { ScannerMatrixSkeleton } from "./ui/EditorialSkeletons";
import { HtmlLaserScanCard, type LaserScanLine } from "./ui/HtmlLaserScanCard";
import { BorderTrail, FadeInSection } from "./ui/MotionPrimitives";

interface ProbePreset {
  niche: string;
  city: string;
  intentSuffix: string;
}

const PROBE_PRESETS: ProbePreset[] = [
  { niche: "Dental clinics", city: "Chennai", intentSuffix: "appointment" },
  { niche: "CNC machinery manufacturers", city: "Coimbatore", intentSuffix: "" },
  { niche: "Coworking spaces", city: "Bengaluru", intentSuffix: "" },
  { niche: "Arts & science colleges", city: "Madurai", intentSuffix: "placements" },
  { niche: "Luxury beauty salons", city: "Kochi", intentSuffix: "" },
];

export function LiveProbeView() {
  const [niche, setNiche] = useState(PROBE_PRESETS[1].niche);
  const [city, setCity] = useState(PROBE_PRESETS[1].city);
  const [intentSuffix, setIntentSuffix] = useState(PROBE_PRESETS[1].intentSuffix);
  const [showAdvancedQuery, setShowAdvancedQuery] = useState(false);
  const [customQueriesText, setCustomQueriesText] = useState("");
  const [maxBusinesses, setMaxBusinesses] = useState(4);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LiveProbeResponse | null>(null);

  const builtQuery = `${niche.trim()} ${city.trim()} ${intentSuffix.trim()}`
    .replace(/\s+/g, " ")
    .trim();

  const applyPreset = (preset: ProbePreset) => {
    setNiche(preset.niche);
    setCity(preset.city);
    setIntentSuffix(preset.intentSuffix);
    setCustomQueriesText("");
    setShowAdvancedQuery(false);
  };

  const handleRunProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const queries =
        showAdvancedQuery && customQueriesText.trim()
          ? customQueriesText
              .split("\n")
              .map((q) => q.trim())
              .filter(Boolean)
          : [builtQuery].filter(Boolean);

      const data = await api.runLiveProbe({
        queries,
        max_businesses: maxBusinesses,
        max_total_fetches: Math.min(12, maxBusinesses * 2),
        max_pages_per_domain: 2,
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Website scan failed.");
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = showAdvancedQuery
    ? Boolean(customQueriesText.trim())
    : Boolean(niche.trim() && city.trim());

  // Build dynamic DOM-to-Proof laser lines from live scanned lead when available
  const liveLaserLines: LaserScanLine[] | undefined = (() => {
    const lead = result?.leads[0];
    if (!lead) return undefined;
    const sig = lead.technical_signals;
    const lines: LaserScanLine[] = [];
    if (sig.whatsapp_links[0]) {
      lines.push({
        id: "live-wa",
        prefix: '<a href="',
        highlight: sig.whatsapp_links[0].replace(/^https?:\/\//, "").slice(0, 34),
        suffix: '">WhatsApp</a>',
        chipLabel: "Active WhatsApp",
        chipIcon: "whatsapp",
        tone: "emerald",
      });
    }
    if (sig.mailto_links[0]) {
      lines.push({
        id: "live-mail",
        prefix: '<a href="',
        highlight: sig.mailto_links[0].slice(0, 36),
        suffix: '">Contact</a>',
        chipLabel: "Direct Email Found",
        chipIcon: "email",
        tone: "emerald",
      });
    }
    if (sig.booking_form_actions[0] || sig.has_contact_or_inquiry_form) {
      lines.push({
        id: "live-form",
        prefix: '<form action="',
        highlight: (sig.booking_form_actions[0] || "/contact-inquiry").slice(0, 32),
        suffix: '" method="post">',
        chipLabel: sig.has_online_booking ? "Online Booking Form" : "B2B Inquiry Form",
        chipIcon: "form",
        tone: "amber",
      });
    }
    if (lead.pages_inspected[1]) {
      let path = "/contact";
      try {
        path = new URL(lead.pages_inspected[1]).pathname || "/contact";
      } catch {
        path = "/subpage";
      }
      lines.push({
        id: "live-sub",
        prefix: '<a href="',
        highlight: path.slice(0, 32),
        suffix: '">Verified Subpage</a>',
        chipLabel: `${path} Verified`,
        chipIcon: "subpage",
        tone: "emerald",
      });
    }
    return lines.length >= 2 ? lines : undefined;
  })();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Obsidian + Warm Alabaster Guided Scanner Card */}
      <FadeInSection className="relative overflow-hidden rounded-2xl border border-[#E2E0D8] bg-white shadow-2xs">
        {loading && <BorderTrail />}

        {/* Obsidian Command Header */}
        <div className="bg-[#0B0D12] px-6 py-5 text-[#F6F5F1]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
                <Radar className="h-3.5 w-3.5" />
                Instant Website Signal Scanner
              </span>
              <h1 className="font-display mt-1 text-xl font-bold tracking-tight text-[#F6F5F1]">
                Inspect Live Business Websites Side by Side
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#A1A5B2]">
                Pair a specific business niche with a target city so the scanner targets real
                company domains—automatically skipping marketplaces, directories, and encyclopedias.
              </p>
            </div>
            <div className="hidden rounded-xl border border-[#232734] bg-[#12151E] px-3.5 py-2 text-right sm:block">
              <div className="text-[10px] font-semibold tracking-wider text-[#8F94A3] uppercase">
                Verification Mode
              </div>
              <div className="font-mono-code mt-0.5 text-xs font-semibold text-emerald-400">
                Live HTML Signals · 0 Hallucinations
              </div>
            </div>
          </div>
        </div>

        {/* Guided Niche + City Form */}
        <div className="p-6">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold text-[#5C5F6A]">Quick fill:</span>
            {PROBE_PRESETS.map((p) => {
              const isSelected =
                !showAdvancedQuery &&
                niche.toLowerCase() === p.niche.toLowerCase() &&
                city.toLowerCase() === p.city.toLowerCase();
              return (
                <button
                  key={`${p.niche}-${p.city}`}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className={`cursor-glow rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                    isSelected
                      ? "border-[#0B0D12] bg-[#0B0D12] text-[#F6F5F1]"
                      : "border-[#E2E0D8] bg-[#FAF9F5] text-[#111318] hover:border-amber-400 hover:bg-amber-50/70"
                  }`}
                >
                  {p.niche} · {p.city}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleRunProbe} className="mt-4 space-y-4">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="md:col-span-6">
                <label
                  htmlFor="scanner-niche"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#111318]"
                >
                  <Building2 className="h-3.5 w-3.5 text-amber-600" />
                  Business Niche
                </label>
                <input
                  id="scanner-niche"
                  type="text"
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  placeholder="e.g., Sports equipment manufacturers, Dental clinics"
                  className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3.5 py-2.5 text-xs text-[#111318] placeholder:text-[#8F94A3] focus:border-[#0B0D12] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="scanner-city"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#111318]"
                >
                  <MapPin className="h-3.5 w-3.5 text-amber-600" />
                  Target City
                </label>
                <input
                  id="scanner-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g., Coimbatore, Chennai"
                  className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3.5 py-2.5 text-xs text-[#111318] placeholder:text-[#8F94A3] focus:border-[#0B0D12] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="scanner-focus"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#111318]"
                >
                  <Globe className="h-3.5 w-3.5 text-[#5C5F6A]" />
                  Page Focus (Optional)
                </label>
                <input
                  id="scanner-focus"
                  type="text"
                  value={intentSuffix}
                  onChange={(e) => setIntentSuffix(e.target.value)}
                  placeholder="official website contact"
                  className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3.5 py-2.5 text-xs text-[#111318] placeholder:text-[#8F94A3] focus:border-[#0B0D12] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Live Query Preview + Optional Multi-Query Override */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] px-3.5 py-2 text-[11px]">
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-[#5C5F6A]">Search query: </span>
                <span className="font-mono-code text-[#111318] break-all">
                  {builtQuery || "Enter a business niche and city above"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!showAdvancedQuery && !customQueriesText) {
                    setCustomQueriesText(builtQuery);
                  }
                  setShowAdvancedQuery((v) => !v);
                }}
                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#5C5F6A] hover:text-[#111318]"
              >
                <SlidersHorizontal className="h-3 w-3" />
                {showAdvancedQuery ? "Use Niche + City fields" : "Custom multi-query"}
              </button>
            </div>

            {showAdvancedQuery && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#111318]">
                  Custom search queries (one per line)
                </label>
                <textarea
                  value={customQueriesText}
                  onChange={(e) => setCustomQueriesText(e.target.value)}
                  rows={2}
                  className="font-mono-code w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] p-3 text-xs text-[#111318] focus:border-[#0B0D12] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2.5 text-xs text-[#5C5F6A]">
                <span className="font-semibold text-[#111318]">Websites to scan:</span>
                <input
                  type="range"
                  min={1}
                  max={6}
                  value={maxBusinesses}
                  onChange={(e) => setMaxBusinesses(Number(e.target.value))}
                  className="accent-amber-600"
                />
                <span className="font-mono-code font-bold text-[#111318] tabular-nums">
                  {maxBusinesses}
                </span>
              </label>

              <button
                type="submit"
                disabled={loading || !canSubmit}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B0D12] px-5 py-2.5 text-xs font-semibold text-[#F6F5F1] transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                ) : (
                  <Radar className="h-3.5 w-3.5 text-amber-400" />
                )}
                {loading ? "Scanning live websites..." : "Run Live Signal Scan"}
              </button>
            </div>
          </form>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {error}
            </div>
          )}

          {/* Interactive Live HTML DOM-to-Proof Laser Scan Stage */}
          <div className="mt-5 rounded-2xl border border-[#232734] bg-[#12151E] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-xs font-bold tracking-wide text-[#F6F5F1] uppercase">
                Live HTML DOM-to-Proof Laser Inspector
              </span>
              <span className="font-mono-code text-[10.5px] text-slate-400">
                {loading
                  ? `Sweeping live HTML for ${niche.trim() || "targets"} · ${city.trim() || "region"}...`
                  : result?.leads[0]
                    ? `Live signals locked from ${result.leads[0].domain}`
                    : "Hover any HTML line or proof chip to inspect extraction"}
              </span>
            </div>
            <HtmlLaserScanCard
              lines={liveLaserLines}
              scanning={loading}
              targetDomainLabel={
                result?.leads[0]?.domain ||
                `${(niche.trim() || "target-niche").toLowerCase().replace(/\s+/g, "-")}.in`
              }
            />
          </div>
        </div>
      </FadeInSection>

      {/* Shimmer Matrix Skeleton while scanning live websites */}
      {loading && <ScannerMatrixSkeleton />}

      {/* Live Scan Results + Side-by-Side HTML Signal Matrix */}
      {!loading && result && (
        <FadeInSection className="space-y-5">
          {/* Summary Banner */}
          <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#111318]">
                Scan Summary · {result.pages_fetched} pages inspected across {result.leads.length}{" "}
                verified business{result.leads.length === 1 ? "" : "es"}
              </h2>
              <span className="font-mono-code rounded-full border border-[#E2E0D8] bg-[#FAF9F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#5C5F6A]">
                {result.rejected_non_business_candidates.length} directories blocked
              </span>
            </div>
            {result.observed_patterns.length > 0 && (
              <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-[#5C5F6A]">
                {result.observed_patterns.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            )}

            {result.warnings.length > 0 && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950">
                <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  Live Search Notices ({result.warnings.length})
                </div>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[11px] text-amber-900/90">
                  {result.warnings.slice(0, 4).map((w, i) => (
                    <li key={i} className="break-words">
                      {w}
                    </li>
                  ))}
                </ul>
                {result.leads.length === 0 && (
                  <p className="mt-1.5 text-[11px] font-medium text-amber-950">
                    Tip: Try shortening the Business Niche or clearing Page Focus so live web search
                    returns official company domains.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Live Side-by-Side HTML Signal Matrix Table */}
          {result.leads.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-[#E2E0D8] bg-white shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#232734] bg-[#0B0D12] px-5 py-3.5 text-[#F6F5F1]">
                <div>
                  <h3 className="font-display text-xs font-bold tracking-wide uppercase">
                    Live HTML Signal Matrix
                  </h3>
                  <p className="text-[11px] text-[#8F94A3]">
                    Deterministic DOM checks verified directly from each company&apos;s public pages
                  </p>
                </div>
                <span className="font-mono-code text-[11px] text-amber-400">
                  {result.leads.length} domain{result.leads.length === 1 ? "" : "s"} mapped
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="border-b border-[#E2E0D8] bg-[#FAF9F5] text-[10px] font-bold tracking-wider text-[#5C5F6A] uppercase">
                    <tr>
                      <th className="px-5 py-3">Business &amp; Domain</th>
                      <th className="px-4 py-3">WhatsApp</th>
                      <th className="px-4 py-3">Booking / Form</th>
                      <th className="px-4 py-3">Direct Email</th>
                      <th className="px-4 py-3">Subpage Proof</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEAE2]">
                    {result.leads.map((lead) => {
                      const sig = lead.technical_signals;
                      const subpageUrl = lead.pages_inspected.find((u) => {
                        try {
                          const p = new URL(u).pathname.replace(/\/+$/, "");
                          return p.length > 1;
                        } catch {
                          return false;
                        }
                      });
                      let subpageLabel: string | null = null;
                      if (subpageUrl) {
                        try {
                          subpageLabel = new URL(subpageUrl).pathname;
                        } catch {
                          subpageLabel = "Subpage";
                        }
                      }
                      const firstEmail = sig.mailto_links[0]
                        ? sig.mailto_links[0].replace(/^mailto:/i, "").split("?")[0]
                        : null;

                      return (
                        <tr
                          key={lead.lead_id}
                          className="transition hover:bg-[#FAF9F5]/80"
                        >
                          <td className="px-5 py-3.5">
                            <div className="font-display font-bold text-[#111318]">
                              {lead.business_name}
                            </div>
                            <a
                              href={lead.primary_url}
                              target="_blank"
                              rel="noreferrer"
                              className="font-mono-code mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#5C5F6A] hover:text-amber-700"
                            >
                              {lead.domain}
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </td>

                          <td className="px-4 py-3.5">
                            {sig.has_whatsapp_widget ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                <MessageCircle className="h-3 w-3" />
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#8F94A3]">
                                <Minus className="h-3 w-3" />
                                None
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            {sig.has_online_booking ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                <CheckCircle2 className="h-3 w-3" />
                                Online Booking
                              </span>
                            ) : sig.has_contact_or_inquiry_form ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                                <CheckCircle2 className="h-3 w-3" />
                                Inquiry Form
                              </span>
                            ) : sig.phone_only_booking_signal ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E0D8] bg-[#FAF9F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#111318]">
                                Phone Only
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#8F94A3]">
                                <Minus className="h-3 w-3" />
                                None
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            {firstEmail ? (
                              <span className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[#E2E0D8] bg-[#FAF9F5] px-2.5 py-0.5 text-[11px] font-medium text-[#111318]">
                                <Mail className="h-3 w-3 text-amber-600" />
                                {firstEmail}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#8F94A3]">
                                <Minus className="h-3 w-3" />
                                Not listed
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            {subpageLabel ? (
                              <span className="font-mono-code inline-block max-w-[180px] truncate rounded-md border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                                {subpageLabel}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#8F94A3]">Homepage only</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result.rejected_non_business_candidates.length > 0 && (
            <div className="rounded-2xl border border-[#E2E0D8] bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111318]">
                <ShieldBan className="h-4 w-4 text-rose-600" />
                Automatically Skipped Directories, Marketplaces &amp; Articles (
                {result.rejected_non_business_candidates.length})
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {result.rejected_non_business_candidates.map((c) => (
                  <span
                    key={c.normalized_url}
                    className="rounded-lg border border-[#E2E0D8] bg-[#FAF9F5] px-2.5 py-1 text-[11px] text-[#5C5F6A]"
                    title={c.classification_reason}
                  >
                    <strong className="font-mono-code text-[#111318]">{c.domain}</strong> ·{" "}
                    {formatClassification(c.classification)}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {result.leads.map((lead, idx) => (
              <LeadCard key={lead.lead_id} lead={lead} defaultExpanded={idx === 0} />
            ))}
          </div>
        </FadeInSection>
      )}
    </div>
  );
}
