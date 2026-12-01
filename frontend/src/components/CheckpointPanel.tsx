import { useState } from "react";
import { Compass, Hand, Loader2, Play, Sparkles } from "lucide-react";
import type { FounderDecision, StrategicCheckpoint } from "../types";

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

export function CheckpointPanel({
  checkpoint,
  existingDecision,
  selectedLeadIds,
  submitting,
  onSubmit,
}: Props) {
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
    <div className="rounded-xl border-2 border-indigo-300 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Hand className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-slate-900 uppercase">
              Human Decision Checkpoint
            </h2>
            <p className="text-xs text-slate-500">
              System paused before outreach. Your choice visibly controls Stage 6 positioning &amp; drafts.
            </p>
          </div>
        </div>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          {selectedLeadIds.length} lead(s) selected for drafting
        </span>
      </div>

      {/* Observed Run Patterns & Strategic Tensions */}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Compass className="h-3.5 w-3.5 text-indigo-600" />
            Observed Patterns in This Run
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
            {checkpoint.observed_run_patterns.map((p, idx) => (
              <li key={idx}>{p}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            Strategic Tensions &amp; Trade-Offs
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
            {checkpoint.strategic_tensions.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Counterfactual Strategy Options */}
      <div className="mt-4">
        <label className="mb-2 block text-xs font-semibold tracking-wider text-slate-500 uppercase">
          Choose Counterfactual Positioning Strategy
        </label>
        <div className="grid gap-3 md:grid-cols-3">
          {checkpoint.options.map((opt) => {
            const isSelected = selectedOption === opt.option_id;
            const isRecommended = checkpoint.recommended_option_id === opt.option_id;
            return (
              <button
                key={opt.option_id}
                type="button"
                onClick={() => setSelectedOption(opt.option_id)}
                className={`flex flex-col rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? "border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-200"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">{opt.label}</span>
                  {isRecommended && (
                    <span className="shrink-0 rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      Recommended
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-slate-700">{opt.positioning_angle}</p>
                <div className="mt-2 text-[11px] font-medium text-indigo-700">
                  Target: {opt.target_segment}
                </div>
                {opt.trade_off_risks.length > 0 && (
                  <div className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    Risk: {opt.trade_off_risks[0]}
                  </div>
                )}
                {opt.is_hypothesis && (
                  <span className="mt-2 inline-block w-fit rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                    Hypothesis (Sparse Evidence)
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Custom & Monitor-Only Choices */}
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSelectedOption("custom")}
            className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
              selectedOption === "custom"
                ? "border-indigo-600 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-200"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
            }`}
          >
            Custom Strategy Override (Write your own positioning angle)
          </button>
          <button
            type="button"
            onClick={() => setSelectedOption("monitor_only")}
            className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
              selectedOption === "monitor_only"
                ? "border-slate-800 bg-slate-900 text-white"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300"
            }`}
          >
            Monitor Only (Complete audit without generating outreach drafts)
          </button>
        </div>

        {selectedOption === "custom" && (
          <textarea
            value={customStrategy}
            onChange={(e) => setCustomStrategy(e.target.value)}
            rows={2}
            placeholder="Describe your exact positioning angle (e.g., Offer a 7-day WhatsApp missed-call triage pilot alongside existing phone reception)..."
            className="mt-2.5 w-full rounded-lg border border-indigo-300 p-2.5 text-xs focus:border-indigo-500 focus:outline-none"
          />
        )}

        <div className="mt-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            Optional Founder Guidance / Tone Notes
          </label>
          <input
            type="text"
            value={founderNotes}
            onChange={(e) => setFounderNotes(e.target.value)}
            placeholder="e.g., Keep outreach under 90 words, reference only verified career or booking facts."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Execute Button */}
      <div className="mt-4 flex items-center justify-end gap-3 border-t border-slate-100 pt-3">
        <button
          type="button"
          disabled={submitting || (selectedOption === "custom" && !customStrategy.trim())}
          onClick={handleApprove}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {selectedOption === "monitor_only"
            ? "Record Decision & Finalize Audit"
            : "Approve Strategy & Generate Grounded Drafts"}
        </button>
      </div>
    </div>
  );
}
