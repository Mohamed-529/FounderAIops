/**
 * Executive Human Decision Checkpoint Brief.
 * Deep Obsidian command header with breathing amber stop-gate paired with
 * 3D cursor-tracking SpotlightTiltCards, visual risk meters, and a Magnetic Approve CTA.
 */
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, Compass, Hand, Loader2, Play, Sparkles } from "lucide-react";
import { humanizeProse } from "../lib/labels";
import type { FounderDecision, StrategicCheckpoint, TradeOffOption } from "../types";
import { MagneticButton, SpotlightTiltCard } from "./ui/MotionPrimitives";

interface Props {
  checkpoint: StrategicCheckpoint;
  existingDecision?: FounderDecision | null;
  selectedLeadIds: string[];
  submitting: boolean;
  onSubmit: (payload: {
    selected_option_id: string;
    custom_strategy_override?: string | null;
    included_lead_ids?: string[] | null;
    founder_notes?: string;
  }) => Promise<void>;
}

function getRiskMeter(opt: TradeOffOption, isRecommended: boolean): {
  level: 1 | 2 | 3;
  label: string;
  barColor: string;
} {
  if (opt.is_hypothesis) {
    return { level: 3, label: "Higher Uncertainty", barColor: "bg-amber-500" };
  }
  if (isRecommended) {
    return { level: 1, label: "Lowest Risk · Best Grounded", barColor: "bg-emerald-600" };
  }
  return { level: 2, label: "Balanced Trade-Off", barColor: "bg-amber-600" };
}

export function CheckpointPanel({
  checkpoint,
  existingDecision,
  selectedLeadIds,
  submitting,
  onSubmit,
}: Props) {
  const prefersReduced = useReducedMotion();
  const [selectedOption, setSelectedOption] = useState<string>(
    existingDecision?.selected_option_id ||
      checkpoint.recommended_option_id ||
      checkpoint.options[0]?.option_id ||
      "monitor_only"
  );
  const [customStrategy, setCustomStrategy] = useState<string>(
    existingDecision?.custom_strategy_override || ""
  );
  const [founderNotes, setFounderNotes] = useState<string>(
    existingDecision?.founder_notes || ""
  );

  const handleApprove = async () => {
    await onSubmit({
      selected_option_id: selectedOption,
      custom_strategy_override: selectedOption === "custom" ? customStrategy : null,
      included_lead_ids: selectedLeadIds,
      founder_notes: founderNotes,
    });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#232734] bg-white shadow-sm">
      {/* Deep Obsidian Executive Command Banner */}
      <div className="bg-[#0B0D12] px-6 py-5 text-[#F6F5F1]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
              {!existingDecision && !prefersReduced && (
                <motion.span
                  aria-hidden="true"
                  initial={{ scale: 1, opacity: 0.65 }}
                  animate={{ scale: 1.55, opacity: 0 }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
                  className="pointer-events-none absolute inset-0 rounded-xl bg-amber-400/50"
                />
              )}
              <div className="relative z-10 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-400/35">
                <Hand className="h-5 w-5" />
              </div>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-code text-[10px] font-semibold tracking-wider text-amber-400 uppercase">
                  {existingDecision ? "Decision Recorded" : "System Paused · Action Required"}
                </span>
              </div>
              <h2 className="font-editorial mt-0.5 text-2xl font-normal tracking-tight text-[#F6F5F1]">
                Executive Decision Brief
              </h2>
            </div>
          </div>

          <span className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 font-mono-code text-xs font-medium text-emerald-300">
            {selectedLeadIds.length} prospect{selectedLeadIds.length === 1 ? "" : "s"} in scope
          </span>
        </div>

        {/* Observed Patterns & Strategic Tensions on Dark Surface */}
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[#232734] bg-[#12151E] p-4">
            <div className="flex items-center gap-1.5 font-display text-xs font-semibold text-emerald-400">
              <Compass className="h-3.5 w-3.5" />
              Patterns Observed in This Run
            </div>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
              {checkpoint.observed_run_patterns.map((p, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-400" />
                  <span>{humanizeProse(p)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-[#232734] bg-[#12151E] p-4">
            <div className="flex items-center gap-1.5 font-display text-xs font-semibold text-amber-400">
              <Sparkles className="h-3.5 w-3.5" />
              Strategic Trade-Offs to Weigh
            </div>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
              {checkpoint.strategic_tensions.map((t, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-400" />
                  <span>{humanizeProse(t)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Warm Alabaster Counterfactual Strategy Cards with 3D Tilt + Cursor Spotlight */}
      <div className="bg-[#FAF9F5] p-6">
        <div className="mb-3 flex items-center justify-between">
          <label className="font-mono-code text-[11px] font-semibold tracking-wider text-[#5C5F6A] uppercase">
            Select Counterfactual Positioning Strategy
          </label>
          <span className="text-[11px] text-[#5C5F6A]">
            Your choice directly shapes every outreach draft
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {checkpoint.options.map((opt) => {
            const isSelected = selectedOption === opt.option_id;
            const isRecommended = checkpoint.recommended_option_id === opt.option_id;
            const risk = getRiskMeter(opt, isRecommended);
            return (
              <SpotlightTiltCard
                key={opt.option_id}
                selected={isSelected}
                onClick={() => setSelectedOption(opt.option_id)}
                spotlightColor={
                  isRecommended
                    ? "rgba(16, 185, 129, 0.14)"
                    : "rgba(245, 158, 11, 0.14)"
                }
              >
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                        isRecommended
                          ? "bg-[#0B0D12] text-amber-400"
                          : opt.is_hypothesis
                            ? "bg-amber-100 text-amber-900"
                            : "bg-[#F6F5F1] text-[#5C5F6A]"
                      }`}
                    >
                      {isRecommended
                        ? "Recommended"
                        : opt.is_hypothesis
                          ? "Hypothesis"
                          : "Alternative"}
                    </span>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        isSelected
                          ? "border-[#0B0D12] bg-[#0B0D12] text-amber-400"
                          : "border-[#D4D1C7] bg-white"
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[2.5]" />}
                    </span>
                  </div>

                  <div className="font-display text-sm font-bold leading-snug text-[#111318]">
                    {opt.label}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5C5F6A]">
                    {humanizeProse(opt.positioning_angle)}
                  </p>
                </div>

                {/* Target + Visual Trade-Off Risk Meter */}
                <div className="mt-4 space-y-2.5 border-t border-[#E2E0D8] pt-3 text-[11px]">
                  <div className="font-semibold text-[#111318]">
                    Target:{" "}
                    <span className="font-normal text-[#5C5F6A]">
                      {humanizeProse(opt.target_segment)}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[10px] font-semibold text-[#5C5F6A]">
                      <span>Risk Meter</span>
                      <span>{risk.label}</span>
                    </div>
                    <div className="mt-1 grid grid-cols-3 gap-1">
                      {[1, 2, 3].map((seg) => (
                        <span
                          key={seg}
                          className={`h-1.5 rounded-full ${
                            seg <= risk.level ? risk.barColor : "bg-[#E2E0D8]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {opt.trade_off_risks.length > 0 && (
                    <div className="text-[11px] leading-snug text-[#5C5F6A]">
                      Watch out: {humanizeProse(opt.trade_off_risks[0])}
                    </div>
                  )}
                </div>
              </SpotlightTiltCard>
            );
          })}
        </div>

        {/* Custom & Research-Only Overrides */}
        <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSelectedOption("custom")}
            className={`flex flex-col justify-center rounded-xl border px-4 py-3 text-left transition ${
              selectedOption === "custom"
                ? "border-[#0B0D12] bg-[#0B0D12] text-[#F6F5F1]"
                : "border-[#E2E0D8] bg-white text-[#111318] hover:border-[#0B0D12]/40"
            }`}
          >
            <span className="font-display text-xs font-bold">Write Custom Strategy Override</span>
            <span className="mt-0.5 text-[11px] opacity-75">
              Define your own positioning angle for every draft
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedOption("monitor_only")}
            className={`flex flex-col justify-center rounded-xl border px-4 py-3 text-left transition ${
              selectedOption === "monitor_only"
                ? "border-[#0B0D12] bg-[#0B0D12] text-[#F6F5F1]"
                : "border-[#E2E0D8] bg-white text-[#111318] hover:border-[#0B0D12]/40"
            }`}
          >
            <span className="font-display text-xs font-bold">Research Only (Skip Drafts)</span>
            <span className="mt-0.5 text-[11px] opacity-75">
              Finalize verified prospect brief without writing emails
            </span>
          </button>
        </div>

        {selectedOption === "custom" && (
          <textarea
            value={customStrategy}
            onChange={(e) => setCustomStrategy(e.target.value)}
            rows={2}
            placeholder="Describe your exact positioning angle..."
            className="mt-3 w-full rounded-xl border border-[#0B0D12] bg-white p-3 text-xs text-[#111318] focus:outline-none"
          />
        )}

        <div className="mt-3.5">
          <label className="mb-1 block text-[11px] font-semibold text-[#5C5F6A]">
            Optional Tone &amp; Guidance Notes
          </label>
          <input
            type="text"
            value={founderNotes}
            onChange={(e) => setFounderNotes(e.target.value)}
            placeholder="e.g., Keep outreach under 90 words, zero hard sell, reference only verified website facts."
            className="w-full rounded-xl border border-[#E2E0D8] bg-white px-3.5 py-2.5 text-xs text-[#111318] focus:border-[#0B0D12] focus:outline-none"
          />
        </div>

        {/* Prominent Magnetic Approval Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E0D8] pt-4">
          <span className="text-[11px] text-[#5C5F6A]">
            {existingDecision
              ? "Re-run anytime with a different positioning angle to compare grounded drafts."
              : "Draft-only guarantee — nothing is ever sent automatically without your approval."}
          </span>
          <MagneticButton
            type="button"
            disabled={submitting || (selectedOption === "custom" && !customStrategy.trim())}
            onClick={handleApprove}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 font-display text-xs font-bold text-[#0B0D12] shadow-sm transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {selectedOption === "monitor_only"
              ? "Finalize Research Brief"
              : "Approve Strategy & Write Drafts"}
          </MagneticButton>
        </div>
      </div>
    </div>
  );
}
