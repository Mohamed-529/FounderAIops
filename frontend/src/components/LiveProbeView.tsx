import { useState } from "react";
import { Loader2, Radar, ShieldBan } from "lucide-react";
import { api } from "../api";
import type { LiveProbeResponse } from "../types";
import { LeadCard } from "./LeadCard";

export function LiveProbeView() {
  const [queryText, setQueryText] = useState(
    "multi specialty clinic Chennai appointment booking"
  );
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
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Radar className="h-4 w-4 text-indigo-600" />
              Deterministic Live HTML Signal Probe (Zero LLM Needed)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Runs live DuckDuckGo/Tavily search, filters out Practo/Justdial/MyUpchar/listicles, fetches
              2 pages per real business domain, and deterministically extracts WhatsApp links, booking
              iframes/forms, and phone-only signals directly from raw HTML.
            </p>
          </div>
        </div>

        <form onSubmit={handleRunProbe} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Live Search Queries (one per line)
            </label>
            <textarea
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-700">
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
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radar className="h-3.5 w-3.5" />}
              Run Live HTML Probe
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}
      </div>

      {result && (
        <div className="space-y-4">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
            <div className="text-xs font-bold text-indigo-950">
              Observed Live Patterns ({result.pages_fetched} pages fetched across {result.leads.length} real domains)
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-indigo-900">
              {result.observed_patterns.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>

          {result.rejected_non_business_candidates.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <ShieldBan className="h-4 w-4 text-rose-600" />
                Auto-Rejected Directories / Aggregators / Listicles (
                {result.rejected_non_business_candidates.length})
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {result.rejected_non_business_candidates.map((c) => (
                  <span
                    key={c.normalized_url}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600"
                    title={c.classification_reason}
                  >
                    <strong>{c.domain}</strong> ({c.classification})
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4">
            {result.leads.map((lead) => (
              <LeadCard key={lead.lead_id} lead={lead} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
