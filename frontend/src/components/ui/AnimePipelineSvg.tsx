/**
 * Interactive 7-Stage Signal-to-Decision Flow Diagram (powered by Anime.js v5).
 * Presents human-friendly founder workflow labels without leaking internal code paths or dev jargon.
 */
import { useEffect, useRef, useState } from "react";
import { animate, stagger } from "animejs";

export interface PipelineStageMeta {
  id: string;
  num: string;
  title: string;
  shortDesc: string;
  inputLabel: string;
  outputLabel: string;
  guardrail: string;
  isGate?: boolean;
}

export const PIPELINE_STAGES: PipelineStageMeta[] = [
  {
    id: "s1",
    num: "01",
    title: "Understand Goal",
    shortDesc: "Clarifies your offer & ICP",
    inputLabel: "Your plain-English product offer, target business type, and city",
    outputLabel: "Structured target profile with buying and skip criteria",
    guardrail: "Focused intentionally on 5–8 real businesses per mission.",
  },
  {
    id: "s2",
    num: "02",
    title: "Plan Searches",
    shortDesc: "Targets official business sites",
    inputLabel: "Structured target profile",
    outputLabel: "Targeted searches + key pages to inspect (/appointment, /careers)",
    guardrail: "Respectful browsing budget capped at 12–15 pages total.",
  },
  {
    id: "s3",
    num: "03",
    title: "Scan Websites",
    shortDesc: "Checks real booking & WhatsApp",
    inputLabel: "Live search results",
    outputLabel: "Actual business pages with verified booking, phone, and WhatsApp checks",
    guardrail: "Automatically skips Practo, Justdial, job boards, and blog listicles.",
  },
  {
    id: "s4",
    num: "04",
    title: "Verify Evidence",
    shortDesc: "Matches every quote to source",
    inputLabel: "Live page text & website feature checks",
    outputLabel: "Clickable verified facts separated from guesses and unknowns",
    guardrail: "Any unverified AI claim is automatically blocked before you see it.",
  },
  {
    id: "s5",
    num: "05",
    title: "Rank & Trade-Offs",
    shortDesc: "Spots patterns & skips bad fits",
    inputLabel: "Verified business profiles",
    outputLabel: "Priority rankings plus 3 positioning angles backed by this run",
    guardrail: "Missing website details are marked for manual check, never falsely rejected.",
  },
  {
    id: "gate",
    num: "PAUSE",
    title: "Your Decision",
    shortDesc: "You choose angle & prospects",
    inputLabel: "Verified prospects & real market trade-offs",
    outputLabel: "Your approved strategy, custom note, and selected businesses",
    guardrail: "The workflow always pauses here until you approve how to position outreach.",
    isGate: true,
  },
  {
    id: "s6",
    num: "06",
    title: "Write Drafts",
    shortDesc: "Grounded, copy-ready emails",
    inputLabel: "Verified facts + your chosen strategy",
    outputLabel: "Short, respectful first-contact drafts with clickable citations",
    guardrail: "Draft-only — nothing is ever sent automatically without you.",
  },
  {
    id: "s7",
    num: "07",
    title: "Quality Audit",
    shortDesc: "Verifies 5 accuracy guarantees",
    inputLabel: "Full run evidence, strategy decision, and email drafts",
    outputLabel: "Complete quality report plus shareable Markdown & data exports",
    guardrail: "Every run is checked against all 5 accuracy guarantees before completion.",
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
  const [internalSelected, setInternalSelected] = useState<string>("gate");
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
      duration: 460,
      delay: stagger(50),
      ease: "outCubic",
    });

    const flowAnim = animate(pulses, {
      strokeDashoffset: [24, 0],
      duration: 1500,
      loop: true,
      ease: "linear",
    });

    const gateAnim = animate(gateRing, {
      opacity: [0.3, 0.9, 0.3],
      duration: 2400,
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
    <div ref={containerRef} className="space-y-4">
      <div className="overflow-x-auto pb-1">
        <svg
          viewBox="0 0 920 250"
          className="h-auto w-full min-w-[680px]"
          role="img"
          aria-label="FounderOps AI 7-step research and decision workflow"
        >
          {/* Row 1 connectors */}
          {[0, 1, 2].map((i) => {
            const x1 = 198 + i * 226;
            const x2 = 236 + i * 226;
            return (
              <g key={`r1-${i}`}>
                <line x1={x1} y1={58} x2={x2} y2={58} stroke="#E2E8F0" strokeWidth="2" />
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

          {/* Wrap connector */}
          <path
            d="M 790 98 L 790 124 L 106 124 L 106 150"
            fill="none"
            stroke="#E2E8F0"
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
                <line x1={x1} y1={194} x2={x2} y2={194} stroke="#E2E8F0" strokeWidth="2" />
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

          {/* Row 1 Nodes */}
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
                  rx={14}
                  fill={isSelected ? "#EEF2FF" : "#FFFFFF"}
                  stroke={isSelected ? "#4F46E5" : "#CBD5E1"}
                  strokeWidth={isSelected ? 2 : 1.25}
                />
                <text
                  x={x + 15}
                  y={y + 23}
                  fill={isSelected ? "#4338CA" : "#94A3B8"}
                  fontSize="10"
                  fontWeight="700"
                >
                  STEP {stage.num}
                </text>
                <text x={x + 15} y={y + 45} fill="#0F172A" fontSize="13.5" fontWeight="700">
                  {stage.title}
                </text>
                <text x={x + 15} y={y + 64} fill="#64748B" fontSize="10.5">
                  {stage.shortDesc}
                </text>
              </g>
            );
          })}

          {/* Row 2 Nodes */}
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
                    rx={16}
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
                  rx={14}
                  fill={
                    isGate
                      ? isSelected
                        ? "#312E81"
                        : "#4338CA"
                      : isSelected
                        ? "#ECFDF5"
                        : "#FFFFFF"
                  }
                  stroke={isGate ? "#3730A3" : isSelected ? "#059669" : "#CBD5E1"}
                  strokeWidth={isSelected || isGate ? 2 : 1.25}
                />
                <text
                  x={x + 15}
                  y={y + 23}
                  fill={isGate ? "#C7D2FE" : isSelected ? "#047857" : "#94A3B8"}
                  fontSize="10"
                  fontWeight="700"
                >
                  {isGate ? "FOUNDER CHECKPOINT" : `STEP ${stage.num}`}
                </text>
                <text
                  x={x + 15}
                  y={y + 45}
                  fill={isGate ? "#FFFFFF" : "#0F172A"}
                  fontSize="13.5"
                  fontWeight="700"
                >
                  {stage.title}
                </text>
                <text
                  x={x + 15}
                  y={y + 64}
                  fill={isGate ? "#E0E7FF" : "#64748B"}
                  fontSize="10.5"
                >
                  {stage.shortDesc}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Human-Friendly Selected Step Explanation */}
      {interactive && activeStage && (
        <div className="grid gap-4 border-t border-slate-200/80 pt-4 text-xs md:grid-cols-3">
          <div>
            <div className="text-[11px] font-semibold text-slate-400">What goes in</div>
            <div className="mt-1 font-medium leading-relaxed text-slate-800">
              {activeStage.inputLabel}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-400">What comes out</div>
            <div className="mt-1 font-medium leading-relaxed text-slate-800">
              {activeStage.outputLabel}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-emerald-700">Built-in safeguard</div>
            <div className="mt-1 font-medium leading-relaxed text-slate-800">
              {activeStage.guardrail}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
