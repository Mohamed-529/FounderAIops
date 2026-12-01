import { CheckCircle2, Circle, Hand, Loader2, XCircle } from "lucide-react";
import type { MissionStatus, StageTelemetry } from "../types";

interface Props {
  status: MissionStatus;
  telemetry: StageTelemetry[];
}

const STAGES = [
  { key: "1_goal_interpreter", label: "1. Goal Interpreter" },
  { key: "2_research_planner", label: "2. Research Planner" },
  { key: "3_signal_discovery", label: "3. Signal Discovery" },
  { key: "4_epistemic_evidence_verifier", label: "4. Epistemic Verifier" },
  { key: "5_qualification_and_tradeoff", label: "5. Qualifier & Trade-Off" },
  { key: "checkpoint", label: "Human Checkpoint", isGate: true },
  { key: "6_execution_agent", label: "6. Execution Agent" },
  { key: "7_audit_and_telemetry", label: "7. Audit & Telemetry" },
];

export function PipelineStepper({ status, telemetry }: Props) {
  const byName = new Map(telemetry.map((t) => [t.stage_name, t]));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
          7-Stage Signal-to-Decision Pipeline
        </h2>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
          Status: {status}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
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
              ? "border-emerald-200 bg-emerald-50/60 text-emerald-900"
              : state === "paused"
                ? "border-indigo-400 bg-indigo-50 text-indigo-950 ring-2 ring-indigo-200"
                : state === "running"
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : state === "failed"
                    ? "border-rose-200 bg-rose-50 text-rose-900"
                    : "border-slate-200 bg-slate-50/70 text-slate-500";

          return (
            <div
              key={stage.key}
              className={`flex flex-col justify-between rounded-lg border px-2.5 py-2 transition ${cardStyle}`}
            >
              <div className="flex items-start justify-between gap-1">
                <span className="text-[11px] leading-tight font-semibold">{stage.label}</span>
                {state === "done" && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                {state === "paused" && <Hand className="h-3.5 w-3.5 shrink-0 text-indigo-600" />}
                {state === "running" && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-amber-600" />}
                {state === "failed" && <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600" />}
                {state === "pending" && <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />}
              </div>
              <div className="mt-1.5 text-[10px] opacity-75">
                {stage.isGate
                  ? state === "paused"
                    ? "Awaiting Founder"
                    : state === "done"
                      ? "Decision Recorded"
                      : "Stop Gate"
                  : entry
                    ? `${entry.latency_ms}ms${entry.token_usage?.measured ? ` · ${entry.token_usage.total_tokens} tok` : ""}`
                    : "Pending"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
