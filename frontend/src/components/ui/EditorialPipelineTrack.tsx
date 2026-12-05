/**
 * Sleek Interactive 7-Stage Pipeline Track with Animated SVG Data-Pulse Beam.
 * Stage 01–05 pulse amber up to the breathing Human Decision Checkpoint gate;
 * selecting Stage 06 or 07 shoots an emerald verification beam past the gate.
 */
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Hand, ShieldCheck } from "lucide-react";
import { PIPELINE_STAGES, type PipelineStageMeta } from "./AnimePipelineSvg";

export function EditorialPipelineTrack() {
  const [activeId, setActiveId] = useState<string>("gate");
  const prefersReduced = useReducedMotion();
  const activeIdx = Math.max(
    0,
    PIPELINE_STAGES.findIndex((s) => s.id === activeId)
  );
  const gateIdx = PIPELINE_STAGES.findIndex((s) => s.isGate);
  const activeStage: PipelineStageMeta = PIPELINE_STAGES[activeIdx] || PIPELINE_STAGES[0];
  const isPostGate = activeIdx > gateIdx;
  const isAtGate = activeIdx === gateIdx;

  // Map active index to SVG coordinate along 0..1000 horizontal bus
  const stepWidth = 1000 / PIPELINE_STAGES.length;
  const gateX = (gateIdx + 0.5) * stepWidth;
  const activeX = (activeIdx + 0.5) * stepWidth;
  const preGateTargetX = Math.min(activeX, gateX);

  return (
    <div className="space-y-5">
      {/* Single Connected Horizontal Track with Animated SVG Data-Pulse Bus */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[780px] rounded-2xl border border-[#E2E0D8] bg-white p-3">
          {/* SVG Signal Beam Bus */}
          <div className="relative mb-2.5 px-2">
            <svg
              aria-hidden="true"
              viewBox="0 0 1000 18"
              preserveAspectRatio="none"
              className="h-4.5 w-full overflow-visible"
            >
              {/* Base hairline rail */}
              <line
                x1={stepWidth * 0.5}
                y1="9"
                x2={1000 - stepWidth * 0.5}
                y2="9"
                stroke="#E2E0D8"
                strokeWidth="2"
                strokeLinecap="round"
              />

              {/* Pre-Gate Beam (Stages 01 -> Gate) */}
              <motion.line
                x1={stepWidth * 0.5}
                y1="9"
                x2={preGateTargetX}
                y2="9"
                stroke={isPostGate ? "#059669" : "#D97706"}
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={false}
                animate={{ x2: preGateTargetX }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              />

              {/* Post-Gate Green Verification Beam (Gate -> Stages 06–07) */}
              {isPostGate && (
                <motion.line
                  x1={gateX}
                  y1="9"
                  x2={activeX}
                  y2="9"
                  stroke="#059669"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  initial={prefersReduced ? { pathLength: 1 } : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                />
              )}

              {/* Travelling Data Pulse Dot */}
              {!prefersReduced && activeIdx > 0 && (
                <motion.circle
                  key={`${activeId}-${isPostGate ? "green" : "amber"}`}
                  r="4"
                  cy="9"
                  fill={isPostGate ? "#10B981" : "#F59E0B"}
                  initial={{ cx: stepWidth * 0.5, opacity: 0 }}
                  animate={{
                    cx: [stepWidth * 0.5, activeX],
                    opacity: [0, 1, 1, 0],
                  }}
                  transition={{
                    duration: isPostGate ? 1.8 : 2.1,
                    repeat: Infinity,
                    repeatDelay: 0.9,
                    ease: "easeInOut",
                  }}
                />
              )}

              {/* Node Anchor Dots */}
              {PIPELINE_STAGES.map((stage, i) => {
                const cx = (i + 0.5) * stepWidth;
                const passed = i <= activeIdx;
                const isGate = Boolean(stage.isGate);
                return (
                  <g key={stage.id}>
                    {isGate && isAtGate && !prefersReduced && (
                      <motion.circle
                        cx={cx}
                        cy="9"
                        r="6"
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="2"
                        initial={{ r: 5, opacity: 0.8 }}
                        animate={{ r: 12, opacity: 0 }}
                        transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy="9"
                      r={isGate ? 4.5 : 3.5}
                      fill={
                        isGate
                          ? isPostGate
                            ? "#059669"
                            : "#F59E0B"
                          : passed
                            ? isPostGate
                              ? "#059669"
                              : "#0B0D12"
                            : "#D4D1C7"
                      }
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive 8-Stage Buttons */}
          <div className="relative flex items-stretch justify-between gap-1.5">
            {PIPELINE_STAGES.map((stage) => {
              const isActive = stage.id === activeId;
              const isGate = Boolean(stage.isGate);
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setActiveId(stage.id)}
                  className={`cursor-glow relative z-10 flex flex-1 flex-col items-start rounded-xl px-3 py-2.5 text-left transition-colors ${
                    isActive
                      ? "cursor-glow-dark text-[#F6F5F1]"
                      : isGate
                        ? "bg-amber-50/75 text-amber-950 hover:bg-amber-100/70"
                        : "text-[#111318] hover:bg-[#F6F5F1]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="editorial-pipeline-active-step"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className={`absolute inset-0 -z-10 rounded-xl ${
                        isGate
                          ? "bg-[#0B0D12] ring-1 ring-amber-400/60"
                          : isPostGate
                            ? "bg-[#0B0D12] ring-1 ring-emerald-400/50"
                            : "bg-[#0B0D12]"
                      }`}
                    />
                  )}
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      className={`font-mono-code text-[10px] font-semibold tracking-wider ${
                        isActive
                          ? isGate
                            ? "text-amber-400"
                            : "text-emerald-400"
                          : isGate
                            ? "text-amber-700"
                            : "text-[#8A8D96]"
                      }`}
                    >
                      {isGate ? "PAUSE" : stage.num}
                    </span>
                    {isGate && (
                      <Hand
                        className={`h-3 w-3 shrink-0 ${
                          isActive ? "text-amber-400" : "text-amber-600"
                        }`}
                      />
                    )}
                  </div>
                  <span className="mt-1 text-xs font-semibold leading-snug">{stage.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Smooth Animated Editorial Detail Drawer */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeStage.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className={`rounded-2xl border p-6 ${
            activeStage.isGate
              ? "border-[#232734] bg-[#0B0D12] text-[#F6F5F1]"
              : "border-[#E2E0D8] bg-white text-[#111318]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-current/10 pb-4">
            <div className="flex items-center gap-3">
              <span
                className={`rounded-lg px-2.5 py-1 font-mono-code text-[11px] font-semibold ${
                  activeStage.isGate
                    ? "bg-amber-500/15 text-amber-400 ring-1 ring-amber-400/30"
                    : "bg-[#F6F5F1] text-[#111318] ring-1 ring-[#E2E0D8]"
                }`}
              >
                {activeStage.isGate ? "HUMAN STOP-GATE" : `STAGE ${activeStage.num}`}
              </span>
              <div>
                <h3 className="font-display text-lg font-bold tracking-tight">
                  {activeStage.title}
                </h3>
                <p
                  className={`text-xs ${
                    activeStage.isGate ? "text-slate-400" : "text-[#5C5F6A]"
                  }`}
                >
                  {activeStage.shortDesc}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                activeStage.isGate
                  ? "bg-amber-500/15 text-amber-300"
                  : "bg-emerald-50 text-emerald-800"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {activeStage.isGate ? "Mandatory Founder Approval" : "Verified Deterministic Step"}
            </span>
          </div>

          <div className="mt-4 grid gap-5 text-xs md:grid-cols-3">
            <div>
              <div
                className={`font-mono-code text-[10px] font-semibold tracking-wider uppercase ${
                  activeStage.isGate ? "text-slate-400" : "text-[#8A8D96]"
                }`}
              >
                Input Signal
              </div>
              <p
                className={`mt-1.5 leading-relaxed ${
                  activeStage.isGate ? "text-slate-200" : "text-[#2A2D36]"
                }`}
              >
                {activeStage.inputLabel}
              </p>
            </div>
            <div>
              <div
                className={`font-mono-code text-[10px] font-semibold tracking-wider uppercase ${
                  activeStage.isGate ? "text-slate-400" : "text-[#8A8D96]"
                }`}
              >
                Verified Output
              </div>
              <p
                className={`mt-1.5 leading-relaxed ${
                  activeStage.isGate ? "text-slate-200" : "text-[#2A2D36]"
                }`}
              >
                {activeStage.outputLabel}
              </p>
            </div>
            <div>
              <div
                className={`font-mono-code text-[10px] font-semibold tracking-wider uppercase ${
                  activeStage.isGate ? "text-amber-400" : "text-emerald-700"
                }`}
              >
                Built-In Safeguard
              </div>
              <p
                className={`mt-1.5 font-medium leading-relaxed ${
                  activeStage.isGate ? "text-amber-100" : "text-[#111318]"
                }`}
              >
                {activeStage.guardrail}
              </p>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
