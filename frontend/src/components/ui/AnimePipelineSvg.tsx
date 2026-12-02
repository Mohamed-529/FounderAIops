/**
 * Anime.js (v5 MIT) Custom SVG 7-Stage Signal-to-Decision Pipeline Visualizer.
 * Animates signal flow pulses across stages and highlights the mandatory Human Decision Checkpoint gate.
 */
import { useEffect, useRef, useState } from "react";
import { animate, stagger } from "animejs";

export interface PipelineStageMeta {
  id: string;
  num: string;
  title: string;
  shortDesc: string;
  modulePath: string;
  inputLabel: string;
  outputLabel: string;
  guardrail: string;
  isGate?: boolean;
}

export const PIPELINE_STAGES: PipelineStageMeta[] = [
  {
    id: "s1",
    num: "01",
    title: "Goal Interpreter",
    shortDesc: "Structured MissionSpec JSON",
    modulePath: "founderops/pipeline/interpreter.py",
    inputLabel: "Plain-language founder mission",
    outputLabel: "MissionSpec JSON (offer, ICP, geography, signals)",
    guardrail: "Target count strictly capped at 1–8 real businesses.",
  },
  {
    id: "s2",
    num: "02",
    title: "Research Planner",
    shortDesc: "Queries & Bounded Tool Plan",
    modulePath: "founderops/pipeline/planner.py",
    inputLabel: "MissionSpec JSON",
    outputLabel: "3–6 anti-aggregator search queries + subpage targets",
    guardrail: "Hard ceiling of 12–15 total HTTP fetches, 2 pages/domain.",
  },
  {
    id: "s3",
    num: "03",
    title: "Signal Discovery",
    shortDesc: "Search + Raw HTML Inspector",
    modulePath: "founderops/discovery/html_signals.py",
    inputLabel: "ResearchPlan queries",
    outputLabel: "Real business pages + TechnicalSignals (wa.me, iframes, tel:)",
    guardrail: "Blocks Practo, Justdial, MyUpchar, job boards & listicles before fetch.",
  },
  {
    id: "s4",
    num: "04",
    title: "Epistemic Verifier",
    shortDesc: "Facts vs. Unverified Claims",
    modulePath: "founderops/pipeline/verifier.py",
    inputLabel: "FetchedPage text + HTML TechnicalSignals",
    outputLabel: "VerifiedObservations + trapped invalid_evidence",
    guardrail: "Every LLM quote must match fetched page text verbatim or get rejected.",
  },
  {
    id: "s5",
    num: "05",
    title: "Qualifier & Trade-Off",
    shortDesc: "Adversarial Fit + Tensions",
    modulePath: "founderops/pipeline/qualifier.py",
    inputLabel: "Verified domain evaluations",
    outputLabel: "QUALIFIED / DISQUALIFIED / INSUFFICIENT + 3 Strategy Options",
    guardrail: "Missing data = INSUFFICIENT_EVIDENCE; verified existing stack = DISQUALIFIED.",
  },
  {
    id: "gate",
    num: "STOP",
    title: "Human Checkpoint",
    shortDesc: "Founder Resolves Trade-Offs",
    modulePath: "founderops/pipeline/orchestrator.py",
    inputLabel: "StrategicCheckpoint + Lead Evidence",
    outputLabel: "FounderDecision (chosen/custom strategy + lead edits)",
    guardrail: "Execution pauses in DB at AWAITING_FOUNDER_DECISION until human approval.",
    isGate: true,
  },
  {
    id: "s6",
    num: "06",
    title: "Execution Agent",
    shortDesc: "Evidence-Anchored Drafts",
    modulePath: "founderops/pipeline/executor.py",
    inputLabel: "VerifiedObservations + FounderDecision",
    outputLabel: "Draft-only emails citing verified source URLs",
    guardrail: "Draft-only (human copies/sends); drafts without valid citations are suppressed.",
  },
  {
    id: "s7",
    num: "07",
    title: "Audit & Telemetry",
    shortDesc: "5-Point Accuracy Contract",
    modulePath: "founderops/pipeline/audit.py",
    inputLabel: "Full MissionRun artifacts + Gemini usage metadata",
    outputLabel: "AuditReport (5/5 contracts, latencies, measured tokens)",
    guardrail: "Zero estimated metrics; reports real measured Gemini token counts only.",
  },
];

interface Props {
  interactive?: boolean;
  selectedStageId?: string;
  onSelectStage?: (stage: PipelineStageMeta) => void;
}

export function AnimePipelineSvg({
  interactive = true,
  selectedStageId,
  onSelectStage,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [internalSelected, setInternalSelected] = useState<string>("s3");
  const activeId = selectedStageId ?? internalSelected;

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const nodes = root.querySelectorAll(".anime-stage-node");
    const pulses = root.querySelectorAll(".anime-flow-pulse");
    const gateRing = root.querySelectorAll(".anime-gate-ring");

    const entranceAnim = animate(nodes, {
      opacity: [0, 1],
      translateY: [10, 0],
      duration: 480,
      delay: stagger(55),
      ease: "outCubic",
    });

    const flowAnim = animate(pulses, {
      strokeDashoffset: [24, 0],
      duration: 1400,
      loop: true,
      ease: "linear",
    });

    const gateAnim = animate(gateRing, {
      opacity: [0.35, 0.95, 0.35],
      duration: 2200,
      loop: true,
      ease: "inOutSine",
    });

    return () => {
      entranceAnim.cancel();
      flowAnim.cancel();
      gateAnim.cancel();
    };
  }, []);

  const topRow = PIPELINE_STAGES.slice(0, 4);
  const bottomRow = PIPELINE_STAGES.slice(4, 8);
  const activeStage = PIPELINE_STAGES.find((s) => s.id === activeId) || PIPELINE_STAGES[0];

  const handleClick = (stage: PipelineStageMeta) => {
    if (!interactive) return;
    setInternalSelected(stage.id);
    onSelectStage?.(stage);
  };

  return (
    <div ref={containerRef} className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-bold tracking-wider text-indigo-600 uppercase">
            Live Architecture Blueprint · Anime.js SVG Flow
          </span>
          <h3 className="text-sm font-bold text-slate-900">
            7-Stage Signal-to-Decision Architecture (Click any stage to inspect I/O contract)
          </h3>
        </div>
        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
          Mandatory Human Stop-Gate Between Stage 5 &amp; 6
        </span>
      </div>

      {/* Responsive Clean SVG Architecture Diagram */}
      <div className="overflow-x-auto pb-1">
        <svg
          viewBox="0 0 920 250"
          className="h-auto w-full min-w-[680px]"
          role="img"
          aria-label="FounderOps AI 7-stage signal-to-decision pipeline diagram"
        >
          {/* Row 1 connectors */}
          {[0, 1, 2].map((i) => {
            const x1 = 198 + i * 226;
            const x2 = 236 + i * 226;
            return (
              <g key={`r1-${i}`}>
                <line x1={x1} y1={58} x2={x2} y2={58} stroke="#CBD5E1" strokeWidth="2" />
                <line
                  x1={x1}
                  y1={58}
                  x2={x2}
                  y2={58}
                  stroke="#4F46E5"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                  className="anime-flow-pulse"
                />
                <polygon points={`${x2},58 ${x2 - 7},54 ${x2 - 7},62`} fill="#4F46E5" />
              </g>
            );
          })}

          {/* Wrap connector from Stage 4 down to Stage 5 */}
          <path
            d="M 790 98 L 790 124 L 106 124 L 106 150"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="2"
          />
          <path
            d="M 790 98 L 790 124 L 106 124 L 106 150"
            fill="none"
            stroke="#4F46E5"
            strokeWidth="2"
            strokeDasharray="6 6"
            className="anime-flow-pulse"
          />
          <polygon points="106,152 102,144 110,144" fill="#4F46E5" />

          {/* Row 2 connectors */}
          {[0, 1, 2].map((i) => {
            const x1 = 198 + i * 226;
            const x2 = 236 + i * 226;
            const strokeColor = i === 0 ? "#4F46E5" : "#059669";
            return (
              <g key={`r2-${i}`}>
                <line x1={x1} y1={194} x2={x2} y2={194} stroke="#CBD5E1" strokeWidth="2" />
                <line
                  x1={x1}
                  y1={194}
                  x2={x2}
                  y2={194}
                  stroke={strokeColor}
                  strokeWidth="2"
                  strokeDasharray="6 6"
                  className="anime-flow-pulse"
                />
                <polygon points={`${x2},194 ${x2 - 7},190 ${x2 - 7},198`} fill={strokeColor} />
              </g>
            );
          })}

          {/* Row 1 Nodes (Stages 1-4) */}
          {topRow.map((stage, i) => {
            const x = 14 + i * 226;
            const y = 18;
            const isSelected = activeId === stage.id;
            return (
              <g
                key={stage.id}
                onClick={() => handleClick(stage)}
                className={`anime-stage-node ${interactive ? "cursor-pointer" : ""}`}
              >
                <rect
                  x={x}
                  y={y}
                  width={184}
                  height={80}
                  rx={12}
                  fill={isSelected ? "#EEF2FF" : "#FFFFFF"}
                  stroke={isSelected ? "#4F46E5" : "#CBD5E1"}
                  strokeWidth={isSelected ? 2 : 1.5}
                />
                <text
                  x={x + 14}
                  y={y + 22}
                  fill={isSelected ? "#4338CA" : "#64748B"}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  STAGE {stage.num}
                </text>
                <text x={x + 14} y={y + 44} fill="#0F172A" fontSize="13" fontWeight="700">
                  {stage.title}
                </text>
                <text x={x + 14} y={y + 63} fill="#475569" fontSize="10.5">
                  {stage.shortDesc}
                </text>
              </g>
            );
          })}

          {/* Row 2 Nodes (Stage 5 -> Human Gate -> Stage 6 -> Stage 7) */}
          {bottomRow.map((stage, i) => {
            const x = 14 + i * 226;
            const y = 154;
            const isSelected = activeId === stage.id;
            const isGate = Boolean(stage.isGate);
            return (
              <g
                key={stage.id}
                onClick={() => handleClick(stage)}
                className={`anime-stage-node ${interactive ? "cursor-pointer" : ""}`}
              >
                {isGate && (
                  <rect
                    x={x - 3}
                    y={y - 3}
                    width={190}
                    height={86}
                    rx={14}
                    fill="none"
                    stroke="#6366F1"
                    strokeWidth="2"
                    className="anime-gate-ring"
                  />
                )}
                <rect
                  x={x}
                  y={y}
                  width={184}
                  height={80}
                  rx={12}
                  fill={
                    isGate
                      ? isSelected
                        ? "#312E81"
                        : "#3730A3"
                      : isSelected
                        ? "#ECFDF5"
                        : "#FFFFFF"
                  }
                  stroke={
                    isGate ? "#4338CA" : isSelected ? "#059669" : "#CBD5E1"
                  }
                  strokeWidth={isSelected || isGate ? 2 : 1.5}
                />
                <text
                  x={x + 14}
                  y={y + 22}
                  fill={isGate ? "#C7D2FE" : isSelected ? "#047857" : "#64748B"}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {isGate ? "HUMAN STOP-GATE" : `STAGE ${stage.num}`}
                </text>
                <text
                  x={x + 14}
                  y={y + 44}
                  fill={isGate ? "#FFFFFF" : "#0F172A"}
                  fontSize="13"
                  fontWeight="700"
                >
                  {stage.title}
                </text>
                <text
                  x={x + 14}
                  y={y + 63}
                  fill={isGate ? "#E0E7FF" : "#475569"}
                  fontSize="10.5"
                >
                  {stage.shortDesc}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Stage I/O Detail Drawer */}
      {interactive && activeStage && (
        <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs md:grid-cols-4">
          <div>
            <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              Selected Stage
            </div>
            <div className="mt-1 font-bold text-slate-900">
              {activeStage.num} · {activeStage.title}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-indigo-700 break-all">
              {activeStage.modulePath}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              Input
            </div>
            <div className="mt-1 leading-relaxed text-slate-700">{activeStage.inputLabel}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
              Output
            </div>
            <div className="mt-1 leading-relaxed text-slate-700">{activeStage.outputLabel}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-wider text-emerald-700 uppercase">
              Accuracy Guardrail
            </div>
            <div className="mt-1 leading-relaxed text-slate-700">{activeStage.guardrail}</div>
          </div>
        </div>
      )}
    </div>
  );
}
