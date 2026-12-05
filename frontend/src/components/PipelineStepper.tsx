/**
 * Compact Single-Row Top Progress Rail with Animated SVG Data-Pulse Beam,
 * Breathing Amber Human Decision Gate, and Expandable Stage-Timing Popover.
 * Zero 2-row wrapping — keeps Decision Checkpoint and Prospects immediately visible above the fold.
 */
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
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
  const prefersReduced = useReducedMotion();
  const byName = new Map(telemetry.map((t) => [t.stage_name, t]));
  const totalMs = telemetry.reduce((sum, t) => sum + t.latency_ms, 0);

  const isPausedAtGate = status === "AWAITING_FOUNDER_DECISION";
  const isPostGate = status === "RUNNING_EXECUTION" || status === "COMPLETED";
  const isPreGateActive =
    status === "RUNNING_DISCOVERY" || isPausedAtGate || isPostGate;

  const statusTone =
    status === "COMPLETED"
      ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30"
      : isPausedAtGate
        ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/40"
        : status === "FAILED"
          ? "bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30"
          : "bg-white/10 text-slate-200";

  return (
    <div className="relative rounded-2xl border border-[#232734] bg-[#0B0D12] px-3.5 py-2.5 text-[#F6F5F1]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Single-Row Compact 8-Node Rail with Animated SVG Data-Pulse Beam */}
        <div className="relative flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto overflow-y-hidden py-1">
          {STAGES.map((stage, idx) => {
            const entry = byName.get(stage.key);
            let state: "done" | "paused" | "running" | "failed" | "pending" = "pending";
            if (stage.isGate) {
              if (isPausedAtGate) state = "paused";
              else if (isPostGate) state = "done";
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
                  ? "bg-amber-400 text-[#0B0D12] ring-2 ring-amber-400/40"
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

            const isPreGateConnector = idx < 5;
            const isPostGateConnector = idx >= 5;
            const connectorActive =
              (isPreGateConnector && isPreGateActive && state === "done") ||
              (isPostGateConnector && isPostGate);
            const connectorColor = isPostGateConnector
              ? "#10B981"
              : isPausedAtGate
                ? "#F59E0B"
                : "#10B981";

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
                  <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
                    {/* Breathing Amber Pulse at Human Decision Gate */}
                    {stage.isGate && state === "paused" && !prefersReduced && (
                      <>
                        <motion.span
                          aria-hidden="true"
                          initial={{ scale: 1, opacity: 0.7 }}
                          animate={{ scale: 2.05, opacity: 0 }}
                          transition={{
                            duration: 1.7,
                            repeat: Infinity,
                            ease: "easeOut",
                          }}
                          className="pointer-events-none absolute inset-0 rounded-full bg-amber-400"
                        />
                        <motion.span
                          aria-hidden="true"
                          initial={{ scale: 1, opacity: 0.5 }}
                          animate={{ scale: 1.65, opacity: 0 }}
                          transition={{
                            duration: 1.7,
                            delay: 0.55,
                            repeat: Infinity,
                            ease: "easeOut",
                          }}
                          className="pointer-events-none absolute inset-0 rounded-full border border-amber-300"
                        />
                      </>
                    )}
                    <span
                      className={`relative z-10 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold ${dotClass}`}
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
                  </span>
                  <span className={`whitespace-nowrap text-[11px] ${labelClass}`}>
                    {stage.label}
                  </span>
                </div>

                {/* Animated SVG Signal Connector Segment */}
                {idx < STAGES.length - 1 && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 18 6"
                    className="mx-0.5 h-1.5 w-3 shrink-0 overflow-visible"
                  >
                    <line
                      x1="0"
                      y1="3"
                      x2="18"
                      y2="3"
                      stroke="rgba(255,255,255,0.14)"
                      strokeWidth="1.25"
                      strokeLinecap="round"
                    />
                    {connectorActive && (
                      <>
                        <motion.line
                          x1="0"
                          y1="3"
                          x2="18"
                          y2="3"
                          stroke={connectorColor}
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={{
                            duration: 0.45,
                            delay: isPostGateConnector ? (idx - 5) * 0.14 : idx * 0.05,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        />
                        {!prefersReduced && (
                          <motion.circle
                            r="1.75"
                            cy="3"
                            fill={connectorColor}
                            initial={{ cx: 0, opacity: 0 }}
                            animate={{ cx: [0, 18], opacity: [0, 1, 1, 0] }}
                            transition={{
                              duration: 1.5,
                              delay: idx * 0.16,
                              repeat: Infinity,
                              repeatDelay: 1.4,
                              ease: "linear",
                            }}
                          />
                        )}
                      </>
                    )}
                  </svg>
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
