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

  const passedCount = contracts.filter((item) => item.ok).length;

  const metrics = [
    { label: "Pages Checked", value: audit.total_pages_fetched },
    { label: "Directories Skipped", value: audit.rejected_non_business_candidates },
    { label: "Qualified Prospects", value: audit.qualified_count },
    { label: "Not a Fit", value: audit.disqualified_count },
    { label: "Verified Facts", value: audit.total_verified_observations },
    { label: "Claims Blocked", value: audit.total_invalid_evidence_flagged },
  ];

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl border border-[#E2E0D8] bg-white shadow-2xs">
        {/* Obsidian Scorecard Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B0D12] px-5 py-4 text-[#F6F5F1]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[#F6F5F1]">
                Run Quality &amp; Accuracy Guarantees
              </h2>
              <p className="text-[11px] text-[#8F94A3]">
                {passedCount}/{contracts.length} verification checks passed on live crawled evidence
              </p>
            </div>
          </div>

          <span className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[#232734] bg-[#12151E] px-3 py-1 text-xs font-medium text-[#F6F5F1] tabular-nums">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            Completed in {(audit.total_latency_ms / 1000).toFixed(1)}s
          </span>
        </div>

        <div className="p-5">
          {/* 5 Quality Checks */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {contracts.map((item) => (
              <div
                key={item.title}
                className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                  item.ok
                    ? "border-emerald-200/90 bg-emerald-50/45 text-emerald-950"
                    : "border-rose-200 bg-rose-50 text-rose-950"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-code text-[10px] font-bold tracking-wider uppercase opacity-75">
                    {item.ok ? "Passed" : "Review"}
                  </span>
                  {item.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  )}
                </div>
                <div className="mt-2.5">
                  <div className="font-display text-xs font-bold leading-snug">{item.title}</div>
                  <div className="mt-0.5 text-[11px] opacity-80">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Baseline-Aligned Animated KPI Grid */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {metrics.map((m) => (
              <div
                key={m.label}
                className="flex flex-col justify-between rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] p-3.5"
              >
                <div className="text-[10px] font-semibold leading-tight tracking-wide text-[#5C5F6A] uppercase">
                  {m.label}
                </div>
                <div className="font-display mt-2 text-2xl font-bold text-[#111318]">
                  <AnimatedNumber value={m.value} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Charts */}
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
