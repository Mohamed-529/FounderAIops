import { CheckCircle2, Clock, Cpu, ShieldCheck, XCircle } from "lucide-react";
import type { AuditReport, StageTelemetry } from "../types";

interface Props {
  audit: AuditReport;
  telemetry: StageTelemetry[];
}

export function AuditPanel({ audit, telemetry }: Props) {
  const c = audit.accuracy_contract;
  const contracts = [
    { label: "1. No Fake Entities (Real Public Sites Only)", ok: c.no_fake_entities },
    { label: "2. No Unverified Claims (Code-Verified Provenance)", ok: c.no_unverified_claims },
    { label: "3. No False Disqualifications (Missing != Disqualified)", ok: c.no_false_disqualifications },
    { label: "4. Evidence-Driven Trade-Off Checkpoint", ok: c.evidence_driven_tradeoff },
    { label: "5. Usable Grounded Draft-Only Outreach", ok: c.usable_grounded_outreach },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Stage 7: Audit, Provenance &amp; 5-Point Output Accuracy Contract
          </h2>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {audit.total_latency_ms} ms total
          </span>
          <span className="inline-flex items-center gap-1">
            <Cpu className="h-3.5 w-3.5 text-slate-400" />
            {audit.measured_token_usage.measured
              ? `${audit.measured_token_usage.total_tokens} measured tokens`
              : "Token usage unmeasured"}
          </span>
        </div>
      </div>

      {/* 5-Point Accuracy Contract */}
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {contracts.map((item) => (
          <div
            key={item.label}
            className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
              item.ok
                ? "border-emerald-200 bg-emerald-50/50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            {item.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span className="font-medium leading-snug">{item.label}</span>
          </div>
        ))}
      </div>

      {/* Key Metrics Strip */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {[
          { label: "Pages Fetched", value: audit.total_pages_fetched },
          { label: "Rejected Directories", value: audit.rejected_non_business_candidates },
          { label: "Qualified Leads", value: audit.qualified_count },
          { label: "Disqualified", value: audit.disqualified_count },
          { label: "Verified Facts", value: audit.total_verified_observations },
          { label: "Trapped Invalid Claims", value: audit.total_invalid_evidence_flagged },
        ].map((m) => (
          <div key={m.label} className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5">
            <div className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              {m.label}
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">{m.value}</div>
          </div>
        ))}
      </div>

      {/* Stage Telemetry Table */}
      {telemetry.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                <th className="py-2 pr-3">Stage</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Latency</th>
                <th className="py-2 pr-3">Measured Tokens</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {telemetry.map((t, idx) => (
                <tr key={idx}>
                  <td className="py-2 pr-3 font-mono text-[11px] font-medium text-slate-800">
                    {t.stage_name}
                  </td>
                  <td className="py-2 pr-3">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                      {t.status}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-slate-600">{t.latency_ms} ms</td>
                  <td className="py-2 pr-3 text-slate-600">
                    {t.token_usage?.measured
                      ? `${t.token_usage.total_tokens} (in ${t.token_usage.prompt_tokens} / out ${t.token_usage.candidates_tokens})`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
