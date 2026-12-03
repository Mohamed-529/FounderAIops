/**
 * Bklit-inspired Interactive Data Visualization Components (MIT React + SVG).
 * Clean human founder labels, smooth motion bars, crisp hover states, zero dev jargon.
 */
import { useState } from "react";
import { motion } from "motion/react";
import { formatStageName } from "../../lib/labels";
import type { AuditReport, LeadEvaluation, StageTelemetry } from "../../types";

export function StageLatencyChart({ telemetry }: { telemetry: StageTelemetry[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxMs = Math.max(...telemetry.map((t) => t.latency_ms), 1);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-slate-950">Time Spent per Step</h3>
          <p className="text-[11px] text-slate-500">
            Actual wall-clock duration across each step of this mission
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
          {(telemetry.reduce((s, t) => s + t.latency_ms, 0) / 1000).toFixed(1)}s total
        </span>
      </div>

      <div className="mt-4 space-y-2.5">
        {telemetry.map((stage, idx) => {
          const pct = Math.max(3, Math.round((stage.latency_ms / maxMs) * 100));
          const isHovered = hoveredIdx === idx;
          const label = formatStageName(stage.stage_name);
          const isSlowest = stage.latency_ms === maxMs && maxMs > 0;

          return (
            <div
              key={`${stage.stage_name}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`rounded-lg px-2 py-1.5 transition ${
                isHovered ? "bg-slate-50" : "bg-transparent"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="truncate font-medium text-slate-700">{label}</span>
                <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                  {stage.latency_ms >= 1000
                    ? `${(stage.latency_ms / 1000).toFixed(1)}s`
                    : `${stage.latency_ms}ms`}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.55, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                  className={`h-full rounded-full ${isSlowest ? "bg-indigo-600" : "bg-slate-800"}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LeadSignalChart({
  leads,
  audit,
}: {
  leads: LeadEvaluation[];
  audit: AuditReport;
}) {
  const totalLeads = Math.max(leads.length, 1);

  const signalRows = [
    {
      label: "Phone Booking Only",
      count: leads.filter((l) => l.technical_signals.phone_only_booking_signal).length,
      color: "bg-indigo-600",
    },
    {
      label: "Online Booking Active",
      count: leads.filter((l) => l.technical_signals.has_online_booking).length,
      color: "bg-emerald-600",
    },
    {
      label: "WhatsApp Chat Active",
      count: leads.filter((l) => l.technical_signals.has_whatsapp_widget).length,
      color: "bg-teal-500",
    },
    {
      label: "Dynamic Site (Needs Manual View)",
      count: leads.filter((l) => l.technical_signals.js_shell_suspected).length,
      color: "bg-amber-500",
    },
  ];

  const segments = [
    { label: "Qualified", count: audit.qualified_count, color: "bg-emerald-500", text: "text-emerald-700" },
    { label: "Already Automated", count: audit.disqualified_count, color: "bg-rose-500", text: "text-rose-700" },
    {
      label: "Needs Manual Check",
      count: audit.insufficient_evidence_count,
      color: "bg-amber-400",
      text: "text-amber-700",
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-slate-950">Prospect &amp; Website Signal Mix</h3>
          <p className="text-[11px] text-slate-500">
            Verified capabilities across {leads.length} real business website{leads.length === 1 ? "" : "s"}
          </p>
        </div>
        <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
          {audit.rejected_non_business_candidates} directories filtered
        </span>
      </div>

      {/* Stacked Outcome Bar */}
      <div className="mt-4">
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
          {segments.map((seg) => {
            if (seg.count === 0) return null;
            const widthPct = (seg.count / totalLeads) * 100;
            return (
              <motion.div
                key={seg.label}
                initial={{ width: 0 }}
                animate={{ width: `${widthPct}%` }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className={seg.color}
                title={`${seg.label}: ${seg.count}`}
              />
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px]">
          {segments.map((seg) => (
            <span key={seg.label} className="inline-flex items-center gap-1.5 font-medium text-slate-700 tabular-nums">
              <span className={`h-2 w-2 rounded-full ${seg.color}`} />
              {seg.label}: <strong className={seg.text}>{seg.count}</strong>
            </span>
          ))}
        </div>
      </div>

      {/* Capabilities Breakdown */}
      <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3.5">
        {signalRows.map((row, idx) => {
          const pct = Math.round((row.count / totalLeads) * 100);
          return (
            <div key={row.label}>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-700">{row.label}</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {row.count}/{leads.length} ({pct}%)
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.45, delay: idx * 0.05 }}
                  className={`h-full rounded-full ${row.color}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TokenUsageChart({ audit }: { audit: AuditReport }) {
  const usage = audit.measured_token_usage;
  const total = Math.max(usage.total_tokens, 1);
  const promptPct = usage.measured ? Math.round((usage.prompt_tokens / total) * 100) : 0;
  const outputPct = usage.measured ? Math.max(0, 100 - promptPct) : 0;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-slate-950">AI Processing Usage</h3>
          <p className="text-[11px] text-slate-500">
            Exact reading vs. writing volume reported for this mission
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
            usage.measured ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"
          }`}
        >
          {usage.measured ? `${usage.total_tokens.toLocaleString()} tokens` : "Not measured"}
        </span>
      </div>

      {usage.measured ? (
        <div className="mt-3.5">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${promptPct}%` }}
              transition={{ duration: 0.55 }}
              className="bg-slate-900"
            />
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${outputPct}%` }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="bg-indigo-500"
            />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-900" />
              Page Reading: <strong>{usage.prompt_tokens.toLocaleString()}</strong> ({promptPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />
              Synthesis &amp; Drafts: <strong>{usage.candidates_tokens.toLocaleString()}</strong> ({outputPct}%)
            </span>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-slate-500">No AI usage recorded yet for this mission.</p>
      )}
    </div>
  );
}
