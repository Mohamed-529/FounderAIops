/**
 * Architecture & Provenance Contract Reference Page.
 * Interactive Anime.js 7-stage blueprint + Deterministic HTML Inspector rules + Stack & API contract.
 */
import { Code2, Database, FileCheck2, Globe, ShieldCheck } from "lucide-react";
import type { HealthResponse } from "../types";
import { AnimePipelineSvg } from "../components/ui/AnimePipelineSvg";
import { FadeInSection } from "../components/ui/MotionPrimitives";

interface Props {
  health: HealthResponse | null;
}

const HTML_SIGNALS_SPEC = [
  {
    signal: "WhatsApp Links & Widgets",
    rule: 'Inspects raw <a href> for wa.me/, api.whatsapp.com, chat.whatsapp.com + widget <script src> (wati, interakt, aisensy, gallabox, elfsight).',
    impact: "Combined with online booking, triggers 100% factual DISQUALIFIED status.",
  },
  {
    signal: "Booking Iframes & Engines",
    rule: "Inspects <iframe src>, <a href>, and structured <form> inputs for Calendly, Practo, EkaCare, Zoho Forms, DocPlanner, and multi-field appointment forms.",
    impact: "Separates genuine online scheduling from plain newsletter/contact forms.",
  },
  {
    signal: "Phone-Only Booking Signal",
    rule: "Detects tel: links (URL-decoded) when zero online booking iframes, links, or forms are present.",
    impact: "High-precision P1_IMMEDIATE fit signal when WhatsApp is also absent.",
  },
  {
    signal: "Bounded 2-Page Same-Domain Crawl",
    rule: "Resolves same-domain /appointment, /book, /careers, and /contact links and inspects up to 2 pages per domain within a 15-page hard cap.",
    impact: "Captures front-desk hiring cues & booking subpages missed on homepages.",
  },
  {
    signal: "JS-Shell Honesty Guard",
    rule: "Flags SPAs with <220 visible static chars + #root/__NEXT_DATA__ so missing static elements never cause false disqualifications.",
    impact: "Routes opaque sites to INSUFFICIENT_EVIDENCE instead of guessing.",
  },
];

const API_ENDPOINTS = [
  { method: "GET", path: "/health", desc: "Live backend status, MongoDB ping, provider readiness & budget limits" },
  { method: "POST", path: "/api/v1/missions", desc: "Create a bounded FounderOps mission (status: CREATED)" },
  { method: "POST", path: "/api/v1/missions/{id}/run", desc: "Execute Stages 1–5 and pause at AWAITING_FOUNDER_DECISION" },
  { method: "GET", path: "/api/v1/missions/{id}/checkpoint", desc: "Retrieve leads, HTML signals, invalid_evidence & trade-off options" },
  { method: "POST", path: "/api/v1/missions/{id}/decision", desc: "Record founder strategy & lead edits -> run Stages 6 & 7 (COMPLETED)" },
  { method: "GET", path: "/api/v1/missions/{id}/audit", desc: "Fetch Stage 7 AuditReport, measured tokens & 5-point Accuracy Contract" },
  { method: "GET", path: "/api/v1/missions/{id}/export/markdown", desc: "Download shareable founder Decision Brief (.md)" },
  { method: "GET", path: "/api/v1/missions/{id}/export/json", desc: "Download complete machine-readable provenance pack (.json)" },
  { method: "POST", path: "/api/v1/discovery/probe", desc: "Deterministic live HTML signal discovery (zero LLM key required)" },
];

export function ArchitecturePage({ health }: Props) {
  return (
    <div className="space-y-6">
      <FadeInSection>
        <AnimePipelineSvg interactive />
      </FadeInSection>

      {/* Deterministic HTML Signal Inspector Spec */}
      <FadeInSection delay={0.08} className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center gap-2">
          <Code2 className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Deterministic Pre-LLM HTML Signal Inspector{" "}
            <code className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-medium text-indigo-700">
              html_signals.py
            </code>
          </h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {HTML_SIGNALS_SPEC.map((item) => (
            <div
              key={item.signal}
              className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5"
            >
              <div>
                <h3 className="text-xs font-bold text-slate-900">{item.signal}</h3>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{item.rule}</p>
              </div>
              <div className="mt-3 border-t border-slate-200/70 pt-2 text-[11px] font-medium text-emerald-800">
                {item.impact}
              </div>
            </div>
          ))}
        </div>
      </FadeInSection>

      {/* REST API & Production Stack */}
      <div className="grid gap-6 lg:grid-cols-12">
        <FadeInSection
          delay={0.12}
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-8"
        >
          <div className="mb-3 flex items-center gap-2">
            <Globe className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">FastAPI Production Contract</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-3">Method</th>
                  <th className="py-2 pr-4">Endpoint</th>
                  <th className="py-2">Behavior</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {API_ENDPOINTS.map((ep) => (
                  <tr key={ep.path + ep.method}>
                    <td className="py-2 pr-3">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          ep.method === "POST"
                            ? "bg-indigo-50 text-indigo-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {ep.method}
                      </span>
                    </td>
                    <td className="py-2 pr-4 font-mono text-[11px] font-medium text-slate-800">
                      {ep.path}
                    </td>
                    <td className="py-2 text-slate-600">{ep.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </FadeInSection>

        <FadeInSection
          delay={0.16}
          className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:col-span-4"
        >
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Runtime &amp; Open-Source UI Stack</h2>
          </div>

          <ul className="space-y-2 text-xs text-slate-700">
            <li className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
              <span>Storage Backend</span>
              <strong className="text-slate-900">
                {health?.storage_backend === "mongodb" ? "MongoDB Atlas" : "Local JSON"}
              </strong>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
              <span>Storage Ping</span>
              <strong className="text-emerald-700">{health?.storage_status || "connected"}</strong>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
              <span>LLM Engine</span>
              <strong className="text-slate-900">Gemini Flash + Failover</strong>
            </li>
            <li className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
              <span>Deployment</span>
              <strong className="text-slate-900">Render + Vercel (Free Tier)</strong>
            </li>
          </ul>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-[11px] text-emerald-950">
            <div className="flex items-center gap-1.5 font-bold">
              <FileCheck2 className="h-3.5 w-3.5 text-emerald-600" />
              100% Open-Source Frontend Craft
            </div>
            <p className="mt-1 leading-relaxed text-emerald-900">
              Built with <strong>Motion Primitives</strong> (<code>motion</code>),{" "}
              <strong>Watermelon UI</strong> landing blocks, <strong>Kokonut UI</strong> AI command
              cards, <strong>Bklit</strong> interactive SVG data charts, and{" "}
              <strong>Anime.js v5</strong> SVG pipeline motion.
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>
              Automated CI verified via{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">.github/workflows/ci.yml</code>
            </span>
          </div>
        </FadeInSection>
      </div>
    </div>
  );
}
