/**
 * Judge & Technical Inspector Slide-Over Drawer.
 * All developer telemetry, API contracts, raw stage identifiers, MongoDB/Gemini status,
 * HTML inspector rules, and open-source stack details live cleanly here — never cluttering the main user UI.
 */
import { Code2, Cpu, Database, Globe, ShieldCheck, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import type { HealthResponse, MissionRun } from "../types";

interface Props {
  open: boolean;
  onClose: () => void;
  health: HealthResponse | null;
  activeMission: MissionRun | null;
}

const API_ENDPOINTS = [
  { method: "GET", path: "/health", desc: "Live DB ping, provider flags & bounded budget limits" },
  { method: "POST", path: "/api/v1/missions", desc: "Create bounded mission document" },
  { method: "POST", path: "/api/v1/missions/{id}/run", desc: "Run Stages 1–5 -> pause at checkpoint" },
  { method: "GET", path: "/api/v1/missions/{id}/checkpoint", desc: "Inspect leads, HTML signals & trade-offs" },
  { method: "POST", path: "/api/v1/missions/{id}/decision", desc: "Submit founder decision -> run Stages 6–7" },
  { method: "GET", path: "/api/v1/missions/{id}/audit", desc: "5-point Accuracy Contract & token telemetry" },
  { method: "GET", path: "/api/v1/missions/{id}/export/markdown", desc: "Download Markdown Decision Brief" },
  { method: "GET", path: "/api/v1/missions/{id}/export/json", desc: "Download full provenance JSON" },
  { method: "POST", path: "/api/v1/discovery/probe", desc: "Deterministic live HTML signal probe" },
];

const HTML_RULES = [
  "WhatsApp: raw <a href> (wa.me/, api.whatsapp.com) + widget scripts (wati, interakt, aisensy, elfsight)",
  "Online Booking: <iframe src> + links + structured multi-field <form> (Calendly, Practo, Zoho, EkaCare)",
  "Phone-Only: URL-decoded tel: links with zero online booking forms/iframes detected",
  "Same-Domain 2-Page Inspection: Homepage + /appointment, /book, /careers, or /contact (15-page cap)",
  "JS-Shell Guard: <220 static visible chars + #root/__NEXT_DATA__ -> routes to INSUFFICIENT_EVIDENCE",
];

export function JudgeInspectorDrawer({ open, onClose, health, activeMission }: Props) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-[2px]"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            className="fixed top-0 right-0 z-50 flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
                  <Cpu className="h-4 w-4 text-indigo-300" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Technical &amp; Judge Inspector</h2>
                  <p className="text-[11px] text-slate-500">
                    Internal runtime telemetry, API contracts, and deterministic verification rules
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close technical inspector"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Inspector Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-5 text-xs">
              {/* Runtime Status */}
              <section>
                <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  <Database className="h-3.5 w-3.5 text-indigo-600" />
                  Live Backend Infrastructure
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">Storage</div>
                    <div className="mt-1 font-mono font-semibold text-slate-900">
                      {health?.storage_backend || "unknown"} ({health?.storage_status || "offline"})
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">Providers</div>
                    <div className="mt-1 font-mono font-semibold text-slate-900">
                      Gemini: {health?.providers.gemini_configured ? "ready" : "missing"} · Search:{" "}
                      {health?.providers.tavily_configured ? "tavily+ddgs" : "ddgs"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">Hard Budget</div>
                    <div className="mt-1 font-mono font-semibold text-slate-900">
                      max {health?.budget.max_target_businesses ?? 8} targets /{" "}
                      {health?.budget.max_total_page_fetches ?? 15} fetches
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase">Service Version</div>
                    <div className="mt-1 font-mono font-semibold text-slate-900">
                      {health?.service || "founderops-ai"} v{health?.version || "0.1.0"}
                    </div>
                  </div>
                </div>
              </section>

              {/* Active Mission Raw Telemetry */}
              {activeMission && (
                <section>
                  <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Active Mission Raw Telemetry (#{activeMission.mission_id})
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase">
                        <tr>
                          <th className="px-3 py-2">Stage Key</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Latency</th>
                          <th className="px-3 py-2">Tokens</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {activeMission.telemetry.map((t, i) => (
                          <tr key={i}>
                            <td className="px-3 py-2 text-slate-800">{t.stage_name}</td>
                            <td className="px-3 py-2 text-emerald-700">{t.status}</td>
                            <td className="px-3 py-2 text-slate-600">{t.latency_ms}ms</td>
                            <td className="px-3 py-2 text-slate-600">
                              {t.token_usage?.measured ? t.token_usage.total_tokens : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Deterministic HTML Inspector Rules */}
              <section>
                <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  <Code2 className="h-3.5 w-3.5 text-indigo-600" />
                  Pre-LLM HTML Inspector Rules (html_signals.py)
                </div>
                <ul className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] text-slate-700">
                  {HTML_RULES.map((rule, i) => (
                    <li key={i} className="leading-relaxed">
                      • {rule}
                    </li>
                  ))}
                </ul>
              </section>

              {/* FastAPI Production Endpoints */}
              <section>
                <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  <Globe className="h-3.5 w-3.5 text-indigo-600" />
                  FastAPI REST Contract
                </div>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {API_ENDPOINTS.map((ep) => (
                    <div key={ep.method + ep.path} className="flex items-start gap-2.5 px-3 py-2 text-[11px]">
                      <span
                        className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          ep.method === "POST"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {ep.method}
                      </span>
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-slate-900 break-all">{ep.path}</div>
                        <div className="text-slate-500">{ep.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Open-Source Stack Credits */}
              <section className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] text-slate-600">
                <div className="font-semibold text-slate-900">Architecture &amp; Open-Source Stack</div>
                <p className="mt-1 leading-relaxed">
                  FastAPI · PyMongo Async (MongoDB Atlas) · Gemini Flash (503 failover) · BeautifulSoup4 ·
                  React 19 · Tailwind CSS v4 · Motion Primitives · Anime.js v5 · Bklit SVG Charts ·
                  CI via <code className="rounded bg-white px-1 py-0.5 font-mono">.github/workflows/ci.yml</code>
                </p>
              </section>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
