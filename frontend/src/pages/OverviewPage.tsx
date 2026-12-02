/**
 * Watermelon UI-inspired Landing & Executive Overview Page.
 * Combines Motion Primitives (TextEffect, AnimatedNumber), Anime.js 7-stage SVG blueprint,
 * Precision Over Scale comparison table, and 1-click transition into the live Mission Workbench.
 */
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  Database,
  Hand,
  Radar,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { HealthResponse, MissionSummary } from "../types";
import { AnimePipelineSvg } from "../components/ui/AnimePipelineSvg";
import { AnimatedNumber, FadeInSection, TextEffect } from "../components/ui/MotionPrimitives";

interface Props {
  health: HealthResponse | null;
  missions: MissionSummary[];
  onOpenWorkbench: (missionId?: string) => void;
  onOpenProbe: () => void;
  onOpenArchitecture: () => void;
}

const PRECISION_ROWS = [
  {
    small: "1 mission at a time, 5–8 target businesses per run",
    grade: "Real businesses only — strict separation vs. Practo, Justdial, MyUpchar & listicles",
  },
  {
    small: "Bounded budget (max 12–15 HTTP page fetches, 2/domain)",
    grade: "Code-verified provenance — clickable URL + verbatim quote or HTML attribute",
  },
  {
    small: "Free-tier stack (Gemini, Tavily/DDGS, MongoDB Atlas, Render/Vercel)",
    grade: "Honest adversarial qualification — factual disqualifications + honest unknowns",
  },
  {
    small: "Draft-only outreach (human reviews, copies & sends)",
    grade: "Real decision impact — checkpoint strategy visibly reshapes Stage 6 drafts",
  },
];

const ACCURACY_CARDS = [
  {
    num: "01",
    title: "No Fake Entities",
    desc: "Every shortlisted target resolves to an actual public business website; directories and job boards are auto-rejected.",
  },
  {
    num: "02",
    title: "No Unverified Claims",
    desc: "Every green observation passes deterministic Python HTML inspection or verbatim quote matching; failed LLM claims are trapped in invalid_evidence.",
  },
  {
    num: "03",
    title: "No False Disqualifications",
    desc: "Missing or JS-rendered data becomes INSUFFICIENT_EVIDENCE — never falsely disqualified without verified competitor/automation proof.",
  },
  {
    num: "04",
    title: "Evidence-Driven Trade-Off",
    desc: "The counterfactual Human Decision Checkpoint cites exact patterns discovered in that specific run, never generic advice.",
  },
  {
    num: "05",
    title: "Usable Grounded Outreach",
    desc: "Every email draft cites verified URLs and reflects the founder's approved or custom strategy, ready to copy and send.",
  },
];

export function OverviewPage({
  health,
  missions,
  onOpenWorkbench,
  onOpenProbe,
  onOpenArchitecture,
}: Props) {
  const totalLeads = missions.reduce((sum, m) => sum + m.leads_count, 0);
  const totalDrafts = missions.reduce((sum, m) => sum + m.drafts_count, 0);
  const latestMission = missions[0];

  return (
    <div className="space-y-8">
      {/* Watermelon UI Hero Block */}
      <FadeInSection className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xs md:p-10">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-[11px] font-semibold text-indigo-800">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              FounderOps AI · Signal-to-Decision Engine
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              <TextEffect>Precision Over Scale for Real Founder Discovery</TextEffect>
            </h1>

            <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-600">
              Inspect 5–8 real public business websites per mission using{" "}
              <strong className="text-slate-900">deterministic raw HTML inspection</strong> before
              any LLM runs. Separate verified facts from inferences, pause at a mandatory{" "}
              <strong className="text-slate-900">Human Decision Checkpoint</strong>, and generate
              draft-only outreach strictly anchored to clickable evidence.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenWorkbench(latestMission?.mission_id)}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-600"
              >
                {latestMission ? "Open Latest Mission in Workbench" : "Launch Mission Workbench"}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={onOpenProbe}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700"
              >
                <Radar className="h-3.5 w-3.5 text-indigo-600" />
                Run Live HTML Probe (No LLM Key)
              </button>

              <button
                type="button"
                onClick={onOpenArchitecture}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Inspect System Architecture
              </button>
            </div>
          </div>

          {/* Live System Telemetry Summary Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 lg:col-span-4">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
              <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Live Engine Status
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                {health ? "Connected" : "Checking..."}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Missions</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  <AnimatedNumber value={missions.length} />
                </div>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Leads</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  <AnimatedNumber value={totalLeads} />
                </div>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                <div className="text-[10px] font-semibold text-slate-500 uppercase">Drafts</div>
                <div className="mt-1 text-lg font-bold text-indigo-700">
                  <AnimatedNumber value={totalDrafts} />
                </div>
              </div>
            </div>

            <div className="mt-3.5 space-y-1.5 text-[11px] text-slate-600">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5 text-indigo-600" /> Storage
                </span>
                <strong className="text-slate-900">
                  {health?.storage_backend === "mongodb" ? "MongoDB Atlas" : "Local JSON"}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Code2 className="h-3.5 w-3.5 text-emerald-600" /> HTML Inspector
                </span>
                <strong className="text-slate-900">Pre-LLM Deterministic</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Hand className="h-3.5 w-3.5 text-amber-600" /> Outreach Mode
                </span>
                <strong className="text-slate-900">Human Checkpoint + Draft-Only</strong>
              </div>
            </div>
          </div>
        </div>
      </FadeInSection>

      {/* Anime.js Interactive 7-Stage Pipeline Blueprint */}
      <FadeInSection delay={0.08}>
        <AnimePipelineSvg interactive />
      </FadeInSection>

      {/* Watermelon UI Precision Over Scale Comparison Table */}
      <FadeInSection delay={0.14} className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-bold tracking-wider text-indigo-600 uppercase">
              Engineering Principle
            </span>
            <h2 className="text-base font-bold text-slate-900">
              Intentionally Small Scale · Zero-Compromise Output Accuracy
            </h2>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-2.5 pr-6">Intentionally Small (No Bloat)</th>
                <th className="py-2.5">100% Production-Grade (Zero Compromise)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PRECISION_ROWS.map((row, i) => (
                <tr key={i}>
                  <td className="py-3 pr-6 text-slate-600">{row.small}</td>
                  <td className="py-3 font-medium text-slate-900">
                    <span className="inline-flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{row.grade}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </FadeInSection>

      {/* 5-Point Output Accuracy Contract Showcase */}
      <FadeInSection delay={0.2}>
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Strict 5-Point Output Accuracy Contract (Programmatically Audited Every Run)
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {ACCURACY_CARDS.map((card) => (
            <div
              key={card.num}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs"
            >
              <div>
                <span className="font-mono text-[10px] font-bold text-indigo-600">
                  CONTRACT {card.num}
                </span>
                <h3 className="mt-1.5 text-xs font-bold text-slate-900">{card.title}</h3>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{card.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </FadeInSection>
    </div>
  );
}
