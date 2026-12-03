import { CheckCircle2, Clock, ShieldCheck, XCircle } from "lucide-react";
import type { AuditReport, LeadEvaluation, StageTelemetry } from "../types";
import { AnimatedNumber } from "./ui/MotionPrimitives";
import { LeadSignalChart, StageLatencyChart, TokenUsageChart } from "./ui/BklitCharts";

interface Props {
  audit: AuditReport;
  telemetry: StageTelemetry[];
  leads?: LeadEvaluation[];
}

export function AuditPanel({ audit, telemetry, leads = [] }: Props) {
  const c = audit.accuracy_contract;
  const contracts = [
    { title: "Real Businesses Only", desc: "Directories & blogs removed", ok: c.no_fake_entities },
    { title: "Verified Facts Only", desc: "Every claim tied to source", ok: c.no_unverified_claims },
    { title: "Honest Skips Only", desc: "Missing info never guessed", ok: c.no_false_disqualifications },
    { title: "Evidence-Led Strategy", desc: "Options cite this run", ok: c.evidence_driven_tradeoff },
    { title: "Draft-Only Outreach", desc: "Cited & human-reviewed", ok: c.usable_grounded_outreach },
  ];

  const metrics = [
    { label: "Pages Checked", value: audit.total_pages_fetched },
    { label: "Directories Skipped", value: audit.rejected_non_business_candidates },
    { label: "Qualified Prospects", value: audit.qualified_count },
    { label: "Already Automated", value: audit.disqualified_count },
    { label: "Verified Facts", value: audit.total_verified_observations },
    { label: "Claims Blocked", value: audit.total_invalid_evidence_flagged },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-950">Run Quality &amp; Accuracy Guarantees</h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            Completed in {(audit.total_latency_ms / 1000).toFixed(1)}s
          </span>
        </div>

        {/* 5 Quality Checks */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {contracts.map((item) => (
            <div
              key={item.title}
              className={`flex flex-col justify-between rounded-xl border p-3 ${
                item.ok
                  ? "border-emerald-200/80 bg-emerald-50/40 text-emerald-950"
                  : "border-rose-200 bg-rose-50 text-rose-950"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold tracking-wider uppercase opacity-70">
                  {item.ok ? "Passed" : "Review"}
                </span>
                {item.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                )}
              </div>
              <div className="mt-2">
                <div className="text-xs font-bold leading-snug">{item.title}</div>
                <div className="mt-0.5 text-[11px] opacity-75">{item.desc}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Baseline-Aligned Animated KPI Grid */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="flex flex-col justify-between rounded-xl border border-slate-200/70 bg-slate-50/60 p-3"
            >
              <div className="text-[10px] font-semibold leading-tight tracking-wide text-slate-500 uppercase">
                {m.label}
              </div>
              <div className="mt-2 text-xl font-bold text-slate-950">
                <AnimatedNumber value={m.value} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Bklit Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <StageLatencyChart telemetry={telemetry} />
        <div className="space-y-4">
          <LeadSignalChart leads={leads} audit={audit} />
          <TokenUsageChart audit={audit} />
        </div>
      </div>
    </div>
  );
}
