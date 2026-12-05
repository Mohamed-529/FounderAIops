/**
 * Sleek Interactive 7-Stage Pipeline Track (Obsidian & Warm Alabaster Editorial System).
 * Replaces multi-row box grids with a clean connected track + Framer Motion active-step transitions.
 */
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Hand, ShieldCheck } from "lucide-react";
import { PIPELINE_STAGES, type PipelineStageMeta } from "./AnimePipelineSvg";

export function EditorialPipelineTrack() {
  const [activeId, setActiveId] = useState<string>("gate");
  const activeStage: PipelineStageMeta =
    PIPELINE_STAGES.find((s) => s.id === activeId) || PIPELINE_STAGES[0];

  return (
    <div className="space-y-5">
      {/* Single Connected Horizontal Track (scroll-safe on narrow viewports) */}
      <div className="overflow-x-auto pb-1">
        <div className="relative flex min-w-[780px] items-stretch justify-between gap-1.5 rounded-2xl border border-[#E2E0D8] bg-white p-2">
          {PIPELINE_STAGES.map((stage) => {
            const isActive = stage.id === activeId;
            const isGate = Boolean(stage.isGate);
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveId(stage.id)}
                className={`relative z-10 flex flex-1 flex-col items-start rounded-xl px-3 py-2.5 text-left transition-colors ${
                  isActive
                    ? "text-[#F6F5F1]"
                    : isGate
                      ? "bg-amber-50/70 text-amber-950 hover:bg-amber-100/70"
                      : "text-[#111318] hover:bg-[#F6F5F1]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="editorial-pipeline-active-step"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className={`absolute inset-0 -z-10 rounded-xl ${
                      isGate ? "bg-[#0B0D12] ring-1 ring-amber-400/60" : "bg-[#0B0D12]"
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
