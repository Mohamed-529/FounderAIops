import { useState } from "react";
import { Loader2, Radar, ShieldBan } from "lucide-react";
import { api } from "../api";
import type { LiveProbeResponse } from "../types";
import { LeadCard } from "./LeadCard";
import { BorderTrail, FadeInSection } from "./ui/MotionPrimitives";

const PROBE_PRESETS = [
  { label: "Chennai Clinics", query: "multi specialty clinic Chennai appointment booking" },
  { label: "Bengaluru Dental", query: "dental clinic Bengaluru book appointment" },
  { label: "Hyderabad Physio", query: "physiotherapy clinic Hyderabad contact appointment" },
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
      setError(err instanceof Error ? err.message : "Live probe failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <FadeInSection className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        {loading && <BorderTrail size={140} />}

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold tracking-wider text-indigo-600 uppercase">
              Stage 3 Standalone Inspector · Zero LLM Key Required
            </span>
            <h2 className="mt-1 flex items-center gap-2 text-base font-bold text-slate-900">
              <Radar className="h-4 w-4 text-indigo-600" />
              Deterministic Live HTML Signal Probe
            </h2>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-600">
              Executes live DuckDuckGo/Tavily search, blocks Practo/Justdial/MyUpchar/job boards,
              inspects up to 2 pages per real business domain, and extracts WhatsApp widgets, booking
              iframes/forms, and phone-only{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">tel:</code>{" "}
              signals directly from raw HTML attributes.
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {PROBE_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setQueryText(p.query)}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {p.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleRunProbe} className="mt-3 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Live Search Queries (one per line)
            </label>
            <textarea
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/40 p-3 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-xs text-slate-700">
              <span className="font-semibold">Max Real Businesses:</span>
              <input
                type="range"
                min={1}
                max={6}
                value={maxBusinesses}
                onChange={(e) => setMaxBusinesses(Number(e.target.value))}
                className="accent-indigo-600"
              />
              <span className="font-mono font-bold text-indigo-700">{maxBusinesses}</span>
            </label>
            <button
              type="submit"
              disabled={loading || !queryText.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radar className="h-3.5 w-3.5" />}
              {loading ? "Inspecting Live HTML..." : "Run Live HTML Probe"}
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
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
            <div className="text-xs font-bold text-indigo-950">
              Observed Live Patterns ({result.pages_fetched} pages fetched across {result.leads.length} real domain{result.leads.length === 1 ? "" : "s"})
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-indigo-900">
              {result.observed_patterns.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>

          {result.rejected_non_business_candidates.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <ShieldBan className="h-4 w-4 text-rose-600" />
                Auto-Rejected Directories / Aggregators / Listicles (
                {result.rejected_non_business_candidates.length})
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {result.rejected_non_business_candidates.map((c) => (
                  <span
                    key={c.normalized_url}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600"
                    title={c.classification_reason}
                  >
                    <strong className="text-slate-800">{c.domain}</strong> · {c.classification}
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
