/**
 * Editorial Data Visualization Components (MIT React + SVG + motion/react).
 * Obsidian & Warm Alabaster palette, human founder labels, zero dev jargon.
 */
import { useState } from "react";
import { motion } from "motion/react";
import { formatStageName } from "../../lib/labels";
import type { AuditReport, LeadEvaluation, StageTelemetry } from "../../types";

export function StageLatencyChart({ telemetry }: { telemetry: StageTelemetry[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxMs = Math.max(...telemetry.map((t) => t.latency_ms), 1);

  return (
    <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-xs font-bold text-[#111318]">Time Spent per Step</h3>
          <p className="text-[11px] text-[#5C5F6A]">
            Actual wall-clock duration across each step of this mission
          </p>
        </div>
        <span className="font-mono-code rounded-full border border-[#E2E0D8] bg-[#FAF9F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#111318] tabular-nums">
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
                isHovered ? "bg-[#FAF9F5]" : "bg-transparent"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="truncate font-medium text-[#111318]">{label}</span>
                <span className="font-mono-code shrink-0 font-semibold text-[#111318] tabular-nums">
                  {stage.latency_ms >= 1000
                    ? `${(stage.latency_ms / 1000).toFixed(1)}s`
                    : `${stage.latency_ms}ms`}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EFECE4]">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: pct / 100 }}
                  transition={{ duration: 0.55, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformOrigin: "left" }}
                  className={`h-full w-full rounded-full ${
                    isSlowest ? "bg-amber-600" : "bg-[#0B0D12]"
                  }`}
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
      label: "Phone Contact Only",
      count: leads.filter((l) => l.technical_signals.phone_only_booking_signal).length,
      color: "bg-amber-600",
    },
    {
      label: "Online Booking / Form Active",
      count: leads.filter(
        (l) =>
          l.technical_signals.has_online_booking ||
          Boolean(l.technical_signals.has_contact_or_inquiry_form)
      ).length,
      color: "bg-emerald-600",
    },
    {
      label: "WhatsApp Chat Active",
      count: leads.filter((l) => l.technical_signals.has_whatsapp_widget).length,
      color: "bg-[#0B0D12]",
    },
    {
      label: "Direct Email Listed",
      count: leads.filter((l) => l.technical_signals.mailto_links.length > 0).length,
      color: "bg-teal-600",
    },
  ];

  const segments = [
    {
      label: "Qualified",
      count: audit.qualified_count,
      color: "bg-emerald-600",
      text: "text-emerald-800",
    },
    {
      label: "Skipped / Not a Fit",
      count: audit.disqualified_count,
      color: "bg-rose-500",
      text: "text-rose-800",
    },
    {
      label: "Needs Manual Check",
      count: audit.insufficient_evidence_count,
      color: "bg-amber-500",
      text: "text-amber-800",
    },
  ];

  return (
    <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-xs font-bold text-[#111318]">
            Prospect &amp; Website Signal Mix
          </h3>
          <p className="text-[11px] text-[#5C5F6A]">
            Verified capabilities across {leads.length} real business website
            {leads.length === 1 ? "" : "s"}
          </p>
        </div>
        <span className="font-mono-code rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
          {audit.rejected_non_business_candidates} directories filtered
        </span>
      </div>

      {/* Stacked Outcome Bar */}
      <div className="mt-4">
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#EFECE4]">
          {segments.map((seg) => {
            if (seg.count === 0) return null;
            const widthPct = (seg.count / totalLeads) * 100;
            return (
              <div
                key={seg.label}
                style={{ width: `${widthPct}%` }}
                className={seg.color}
                title={`${seg.label}: ${seg.count}`}
              />
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px]">
          {segments.map((seg) => (
            <span
              key={seg.label}
              className="inline-flex items-center gap-1.5 font-medium text-[#5C5F6A] tabular-nums"
            >
              <span className={`h-2 w-2 rounded-full ${seg.color}`} />
              {seg.label}: <strong className={seg.text}>{seg.count}</strong>
            </span>
          ))}
        </div>
      </div>

      {/* Capabilities Breakdown */}
      <div className="mt-4 space-y-2.5 border-t border-[#ECEAE2] pt-3.5">
        {signalRows.map((row, idx) => {
          const pct = Math.round((row.count / totalLeads) * 100);
          return (
            <div key={row.label}>
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[#111318]">{row.label}</span>
                <span className="font-mono-code font-semibold text-[#111318] tabular-nums">
                  {row.count}/{leads.length} ({pct}%)
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE4]">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: pct / 100 }}
                  transition={{ duration: 0.45, delay: idx * 0.05 }}
                  style={{ transformOrigin: "left" }}
                  className={`h-full w-full rounded-full ${row.color}`}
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
    <div className="rounded-2xl border border-[#E2E0D8] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-xs font-bold text-[#111318]">AI Processing Usage</h3>
          <p className="text-[11px] text-[#5C5F6A]">
            Exact reading vs. writing volume reported for this mission
          </p>
        </div>
        <span
          className={`font-mono-code rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
            usage.measured
              ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border border-[#E2E0D8] bg-[#FAF9F5] text-[#5C5F6A]"
          }`}
        >
          {usage.measured ? `${usage.total_tokens.toLocaleString()} tokens` : "Not measured"}
        </span>
      </div>

      {usage.measured ? (
        <div className="mt-3.5">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#EFECE4]">
            <div style={{ width: `${promptPct}%` }} className="bg-[#0B0D12]" />
            <div style={{ width: `${outputPct}%` }} className="bg-amber-600" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[#5C5F6A]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#0B0D12]" />
              Page Reading:{" "}
              <strong className="font-mono-code text-[#111318]">
                {usage.prompt_tokens.toLocaleString()}
              </strong>{" "}
              ({promptPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#5C5F6A]">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-600" />
              Synthesis &amp; Drafts:{" "}
              <strong className="font-mono-code text-[#111318]">
                {usage.candidates_tokens.toLocaleString()}
              </strong>{" "}
              ({outputPct}%)
            </span>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[#5C5F6A]">No AI usage recorded yet for this mission.</p>
      )}
    </div>
  );
}
