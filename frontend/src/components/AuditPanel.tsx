import { CheckCircle2, Clock, Cpu, ShieldCheck, XCircle } from "lucide-react";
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
    { title: "No Fake Entities", desc: "Real public sites only", ok: c.no_fake_entities },
    { title: "No Unverified Claims", desc: "Code-verified provenance", ok: c.no_unverified_claims },
    { title: "No False Disqualifications", desc: "Missing != disqualified", ok: c.no_false_disqualifications },
    { title: "Evidence-Driven Trade-Off", desc: "Grounded in run patterns", ok: c.evidence_driven_tradeoff },
    { title: "Usable Grounded Outreach", desc: "Draft-only & cited", ok: c.usable_grounded_outreach },
  ];

  const metrics = [
    { label: "Pages Fetched", value: audit.total_pages_fetched },
    { label: "Directories Filtered", value: audit.rejected_non_business_candidates },
    { label: "Qualified Leads", value: audit.qualified_count },
    { label: "Disqualified", value: audit.disqualified_count },
    { label: "Verified Facts", value: audit.total_verified_observations },
    { label: "Trapped Invalid Claims", value: audit.total_invalid_evidence_flagged },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Stage 7: Audit &amp; 5-Point Output Accuracy Contract
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              {(audit.total_latency_ms / 1000).toFixed(1)}s total
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-medium">
              <Cpu className="h-3.5 w-3.5 text-slate-500" />
              {audit.measured_token_usage.measured
                ? `${audit.measured_token_usage.total_tokens.toLocaleString()} measured tokens`
                : "Token usage unmeasured"}
            </span>
          </div>
        </div>

        {/* 5-Point Accuracy Contract */}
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
                  {item.ok ? "PASS" : "FAIL"}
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
              className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 p-3"
            >
              <div className="text-[10px] font-semibold leading-tight tracking-wider text-slate-500 uppercase">
                {m.label}
              </div>
              <div className="mt-2 text-xl font-bold text-slate-900">
                <AnimatedNumber value={m.value} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bklit Interactive Charts Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        <StageLatencyChart telemetry={telemetry} />
        <div className="space-y-4">
          <LeadSignalChart leads={leads} audit={audit} />
          <TokenUsageChart audit={audit} />
        </div>
      </div>

      {/* Stage Telemetry Table */}
      {telemetry.length > 0 && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <h3 className="mb-3 text-xs font-bold tracking-wider text-slate-500 uppercase">
            Per-Stage Execution Telemetry Log
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                  <th className="py-2 pr-4">Stage</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Latency</th>
                  <th className="py-2">Measured Tokens</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {telemetry.map((t, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 pr-4 font-mono text-[11px] font-medium text-slate-800">
                      {t.stage_name}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        {t.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">{t.latency_ms.toLocaleString()} ms</td>
                    <td className="py-2.5 text-slate-600">
                      {t.token_usage?.measured
                        ? `${t.token_usage.total_tokens.toLocaleString()} (in ${t.token_usage.prompt_tokens.toLocaleString()} / out ${t.token_usage.candidates_tokens.toLocaleString()})`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
