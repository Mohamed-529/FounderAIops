/**
 * Compact Single-Row Top Progress Rail with Expandable Stage-Timing Popover.
 * Zero 2-row wrapping — keeps Decision Checkpoint and Prospects immediately visible above the fold.
 */
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Clock, Hand, Loader2, X } from "lucide-react";
import { formatMissionStatus } from "../lib/labels";
import type { MissionStatus, StageTelemetry } from "../types";

interface Props {
  status: MissionStatus;
  telemetry: StageTelemetry[];
}

const STAGES = [
  { key: "1_goal_interpreter", num: "01", label: "Goal" },
  { key: "2_research_planner", num: "02", label: "Plan" },
  { key: "3_signal_discovery", num: "03", label: "Scan" },
  { key: "4_epistemic_evidence_verifier", num: "04", label: "Verify" },
  { key: "5_qualification_and_tradeoff", num: "05", label: "Rank" },
  { key: "checkpoint", num: "GATE", label: "Decision", isGate: true },
  { key: "6_execution_agent", num: "06", label: "Drafts" },
  { key: "7_audit_and_telemetry", num: "07", label: "Audit" },
];

function formatDuration(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${ms}ms`;
}

export function PipelineStepper({ status, telemetry }: Props) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const byName = new Map(telemetry.map((t) => [t.stage_name, t]));
  const totalMs = telemetry.reduce((sum, t) => sum + t.latency_ms, 0);

  const statusTone =
    status === "COMPLETED"
      ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30"
      : status === "AWAITING_FOUNDER_DECISION"
        ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/40"
        : status === "FAILED"
          ? "bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30"
          : "bg-white/10 text-slate-200";

  return (
    <div className="relative rounded-2xl border border-[#232734] bg-[#0B0D12] px-3.5 py-2.5 text-[#F6F5F1]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Single-Row Compact 8-Node Rail — fits cleanly at 1280px–1440px without scrolling */}
        <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto py-0.5">
          {STAGES.map((stage, idx) => {
            const entry = byName.get(stage.key);
            let state: "done" | "paused" | "running" | "failed" | "pending" = "pending";
            if (stage.isGate) {
              if (status === "AWAITING_FOUNDER_DECISION") state = "paused";
              else if (status === "RUNNING_EXECUTION" || status === "COMPLETED") state = "done";
            } else if (entry) {
              state = entry.status === "FAILED" ? "failed" : "done";
            } else if (
              status === "RUNNING_DISCOVERY" &&
              !["6_execution_agent", "7_audit_and_telemetry"].includes(stage.key)
            ) {
              state = "running";
            } else if (
              status === "RUNNING_EXECUTION" &&
              ["6_execution_agent", "7_audit_and_telemetry"].includes(stage.key)
            ) {
              state = "running";
            }

            const dotClass =
              state === "done"
                ? "bg-emerald-500 text-[#0B0D12]"
                : state === "paused"
                  ? "bg-amber-400 text-[#0B0D12] ring-2 ring-amber-400/30"
                  : state === "running"
                    ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50"
                    : state === "failed"
                      ? "bg-rose-500 text-white"
                      : "bg-white/10 text-slate-500";

            const labelClass =
              state === "paused"
                ? "font-semibold text-amber-300"
                : state === "done"
                  ? "font-medium text-slate-200"
                  : state === "running"
                    ? "font-medium text-amber-200"
                    : "text-slate-500";

            return (
              <div key={stage.key} className="flex shrink-0 items-center">
                <div
                  className="flex items-center gap-1 rounded-md px-1 py-0.5"
                  title={
                    entry
                      ? `${stage.label}: ${formatDuration(entry.latency_ms)}`
                      : stage.label
                  }
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${dotClass}`}
                  >
                    {state === "done" ? (
                      <Check className="h-2.5 w-2.5 stroke-[2.75]" />
                    ) : state === "paused" ? (
                      <Hand className="h-2.5 w-2.5" />
                    ) : state === "running" ? (
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    ) : state === "failed" ? (
                      <X className="h-2.5 w-2.5" />
                    ) : (
                      stage.num.slice(0, 2)
                    )}
                  </span>
                  <span className={`whitespace-nowrap text-[11px] ${labelClass}`}>
                    {stage.label}
                  </span>
                </div>

                {idx < STAGES.length - 1 && (
                  <div
                    className={`mx-0.5 h-px w-2 shrink-0 ${
                      state === "done" ? "bg-emerald-500/60" : "bg-white/15"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Right Controls: Status Pill + Stage Timing Popover Trigger */}
        <div className="flex shrink-0 items-center gap-1.5">
          <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${statusTone}`}>
            {formatMissionStatus(status)}
          </span>

          {telemetry.length > 0 && (
            <button
              type="button"
              onClick={() => setPopoverOpen((v) => !v)}
              title="Inspect stage execution timings"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1 font-mono-code text-[10.5px] text-slate-300 transition hover:border-amber-400/40 hover:text-white"
              aria-expanded={popoverOpen}
            >
              <Clock className="h-3 w-3 text-amber-400" />
              <span className="font-sans text-[10.5px] font-medium text-slate-400">Timings</span>
              <span>{formatDuration(totalMs)}</span>
              <ChevronDown
                className={`h-3 w-3 transition-transform ${popoverOpen ? "rotate-180" : ""}`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Expandable Stage-Timing Popover */}
      <AnimatePresence>
        {popoverOpen && telemetry.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="absolute right-4 top-full z-30 mt-2 w-80 rounded-2xl border border-[#232734] bg-[#12151E] p-4 shadow-2xl"
          >
            <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-display text-xs font-bold text-[#F6F5F1]">
                Stage Execution Timings
              </span>
              <button
                type="button"
                onClick={() => setPopoverOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                aria-label="Close timings"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <ul className="space-y-2 text-xs">
              {STAGES.filter((s) => !s.isGate).map((stage) => {
                const entry = byName.get(stage.key);
                return (
                  <li key={stage.key} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-300">
                      <span className="font-mono-code text-[10px] text-slate-500">{stage.num}</span>
                      <span>{stage.label}</span>
                    </span>
                    <span className="font-mono-code text-[11px] text-emerald-400 tabular-nums">
                      {entry ? formatDuration(entry.latency_ms) : "—"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
