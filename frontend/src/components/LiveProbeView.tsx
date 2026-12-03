import { useState } from "react";
import { Loader2, Radar, ShieldBan } from "lucide-react";
import { api } from "../api";
import { formatClassification } from "../lib/labels";
import type { LiveProbeResponse } from "../types";
import { LeadCard } from "./LeadCard";
import { BorderTrail, FadeInSection } from "./ui/MotionPrimitives";

const PROBE_PRESETS = [
  { label: "Coworking Bengaluru", query: "coworking space Bengaluru amenities contact" },
  { label: "Dental Chennai", query: "dental clinic Chennai appointment booking" },
  { label: "Colleges Madurai", query: "arts and science college Madurai placement cell" },
  { label: "Luxury Salons Kochi", query: "luxury beauty salon Kochi official website" },
];

export function LiveProbeView() {
  const [queryText, setQueryText] = useState(PROBE_PRESETS[0].query);
  const [maxBusinesses, setMaxBusinesses] = useState(4);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LiveProbeResponse | null>(null);

  const handleRunProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const queries = queryText
        .split("\n")
        .map((q) => q.trim())
        .filter(Boolean);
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

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <FadeInSection className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        {loading && <BorderTrail size={140} />}

        <div>
          <p className="text-xs font-semibold text-indigo-600">Instant Market Check</p>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-bold tracking-tight text-slate-950">
            <Radar className="h-4 w-4 text-indigo-600" />
            Live Website Scanner
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600">
            Search any local business niche to immediately check which official websites already use
            online booking or WhatsApp chat, and which still rely on phone calls—automatically
            skipping directories and listicles.
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {PROBE_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setQueryText(p.query)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {p.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleRunProbe} className="mt-3.5 space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              What businesses should we check? (one search per line)
            </label>
            <textarea
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-xs text-slate-700">
              <span className="font-semibold">Businesses to scan:</span>
              <input
                type="range"
                min={1}
                max={6}
                value={maxBusinesses}
                onChange={(e) => setMaxBusinesses(Number(e.target.value))}
                className="accent-indigo-600"
              />
              <span className="font-semibold text-indigo-700 tabular-nums">{maxBusinesses}</span>
            </label>
            <button
              type="submit"
              disabled={loading || !queryText.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radar className="h-3.5 w-3.5" />}
              {loading ? "Scanning live websites..." : "Scan Live Websites"}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}
      </FadeInSection>

      {result && (
        <FadeInSection className="space-y-4">
          <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4">
            <div className="text-xs font-bold text-indigo-950">
              Scan Summary ({result.pages_fetched} pages checked across {result.leads.length} real business{result.leads.length === 1 ? "" : "es"})
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-indigo-900">
              {result.observed_patterns.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>

          {result.rejected_non_business_candidates.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <ShieldBan className="h-4 w-4 text-rose-600" />
                Skipped Directories &amp; Articles ({result.rejected_non_business_candidates.length})
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {result.rejected_non_business_candidates.map((c) => (
                  <span
                    key={c.normalized_url}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600"
                    title={c.classification_reason}
                  >
                    <strong className="text-slate-800">{c.domain}</strong> ·{" "}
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
