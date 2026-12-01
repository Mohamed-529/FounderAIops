import { CheckCircle2, Circle, Hand, Loader2, XCircle } from "lucide-react";
import type { MissionStatus, StageTelemetry } from "../types";

interface Props {
  status: MissionStatus;
  telemetry: StageTelemetry[];
}

const STAGES = [
  { key: "1_goal_interpreter", num: "01", label: "Goal Interpreter" },
  { key: "2_research_planner", num: "02", label: "Research Planner" },
  { key: "3_signal_discovery", num: "03", label: "Signal Discovery" },
  { key: "4_epistemic_evidence_verifier", num: "04", label: "Epistemic Verifier" },
  { key: "5_qualification_and_tradeoff", num: "05", label: "Qualifier & Trade-Off" },
  { key: "checkpoint", num: "GATE", label: "Human Checkpoint", isGate: true },
  { key: "6_execution_agent", num: "06", label: "Execution Agent" },
  { key: "7_audit_and_telemetry", num: "07", label: "Audit & Telemetry" },
];

function formatDuration(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${ms}ms`;
}

export function PipelineStepper({ status, telemetry }: Props) {
  const byName = new Map(telemetry.map((t) => [t.stage_name, t]));

  const statusPill =
    status === "COMPLETED"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : status === "AWAITING_FOUNDER_DECISION"
        ? "bg-indigo-50 text-indigo-800 border-indigo-200"
        : status === "FAILED"
          ? "bg-rose-50 text-rose-800 border-rose-200"
          : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          7-Stage Signal-to-Decision Pipeline
        </h2>
        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusPill}`}>
          {status.replaceAll("_", " ")}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {STAGES.map((stage) => {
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

          const cardStyle =
            state === "done"
              ? "border-emerald-200/80 bg-emerald-50/40 text-slate-900"
              : state === "paused"
                ? "border-indigo-400 bg-indigo-50/80 text-indigo-950 ring-2 ring-indigo-200/70"
                : state === "running"
                  ? "border-amber-200 bg-amber-50/70 text-amber-950"
                  : state === "failed"
                    ? "border-rose-200 bg-rose-50/80 text-rose-950"
                    : "border-slate-200/80 bg-slate-50/60 text-slate-500";

          return (
            <div
              key={stage.key}
              className={`flex min-w-0 flex-col justify-between rounded-xl border px-3 py-2.5 transition ${cardStyle}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold tracking-wider text-slate-400">
                  {stage.num}
                </span>
                {state === "done" && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                {state === "paused" && <Hand className="h-3.5 w-3.5 shrink-0 text-indigo-600" />}
                {state === "running" && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-600" />}
                {state === "failed" && <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />}
                {state === "pending" && <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />}
              </div>

              <div className="mt-1 truncate text-xs font-semibold" title={stage.label}>
                {stage.label}
              </div>

              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                {stage.isGate ? (
                  <span className="truncate font-medium">
                    {state === "paused"
                      ? "Awaiting Founder"
                      : state === "done"
                        ? "Decision Recorded"
                        : "Mandatory Pause"}
                  </span>
                ) : entry ? (
                  <>
                    <span className="whitespace-nowrap">{formatDuration(entry.latency_ms)}</span>
                    {entry.token_usage?.measured && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="whitespace-nowrap">
                          {entry.token_usage.total_tokens.toLocaleString()} tok
                        </span>
                      </>
                    )}
                  </>
                ) : (
                  <span>Pending</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
