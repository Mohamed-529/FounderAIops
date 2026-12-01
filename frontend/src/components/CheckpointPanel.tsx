import { useState } from "react";
import { Check, Compass, Hand, Loader2, Play, Sparkles } from "lucide-react";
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
    <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <Hand className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-slate-900">
              Human Decision Checkpoint
            </h2>
            <p className="text-xs text-slate-500">
              Review observed patterns from this run and choose positioning before Stage 6 drafts outreach.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          {selectedLeadIds.length} lead{selectedLeadIds.length === 1 ? "" : "s"} selected
        </span>
      </div>

      {/* Observed Patterns & Strategic Tensions */}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Compass className="h-3.5 w-3.5 text-indigo-600" />
            Observed Patterns in This Run
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
            {checkpoint.observed_run_patterns.map((p, idx) => (
              <li key={idx}>{p}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            Strategic Tensions &amp; Trade-Offs
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
            {checkpoint.strategic_tensions.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Counterfactual Strategy Options */}
      <div className="mt-5">
        <label className="mb-2.5 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          Select Counterfactual Positioning Strategy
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
                className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                  isSelected
                    ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-200"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isRecommended
                          ? "bg-indigo-600 text-white"
                          : opt.is_hypothesis
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {isRecommended
                        ? "Recommended"
                        : opt.is_hypothesis
                          ? "Hypothesis"
                          : "Alternative"}
                    </span>
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {isSelected && <Check className="h-2.5 w-2.5" />}
                    </span>
                  </div>

                  <div className="text-xs font-bold leading-snug text-slate-900">{opt.label}</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {opt.positioning_angle}
                  </p>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5 text-[11px]">
                  <div className="font-semibold text-indigo-700">Target: {opt.target_segment}</div>
                  {opt.trade_off_risks.length > 0 && (
                    <div className="text-slate-500">Trade-off: {opt.trade_off_risks[0]}</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Override & Monitor-Only Choices */}
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSelectedOption("custom")}
            className={`flex flex-col justify-center rounded-xl border px-3.5 py-2.5 text-left transition ${
              selectedOption === "custom"
                ? "border-indigo-600 bg-indigo-50/50 text-indigo-950 ring-2 ring-indigo-200"
                : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300"
            }`}
          >
            <span className="text-xs font-semibold">Custom Strategy Override</span>
            <span className="mt-0.5 text-[11px] opacity-75">
              Write your own positioning angle for Stage 6 drafts
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedOption("monitor_only")}
            className={`flex flex-col justify-center rounded-xl border px-3.5 py-2.5 text-left transition ${
              selectedOption === "monitor_only"
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300"
            }`}
          >
            <span className="text-xs font-semibold">Monitor Only</span>
            <span className="mt-0.5 text-[11px] opacity-75">
              Finalize audit report without generating outreach drafts
            </span>
          </button>
        </div>

        {selectedOption === "custom" && (
          <textarea
            value={customStrategy}
            onChange={(e) => setCustomStrategy(e.target.value)}
            rows={2}
            placeholder="Describe your exact positioning angle (e.g., Offer a 7-day WhatsApp missed-call triage pilot alongside phone reception)..."
            className="mt-3 w-full rounded-xl border border-indigo-300 p-3 text-xs focus:border-indigo-500 focus:outline-none"
          />
        )}

        <div className="mt-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            Optional Founder Tone &amp; Constraint Notes
          </label>
          <input
            type="text"
            value={founderNotes}
            onChange={(e) => setFounderNotes(e.target.value)}
            placeholder="e.g., Keep outreach under 90 words, zero hard sell, cite verified clinic pages only."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <span className="text-[11px] text-slate-500">
          {existingDecision
            ? "You can re-run Stage 6 with a different strategy to compare outreach drafts."
            : "No outreach is ever sent automatically — Stage 6 generates human-ready drafts only."}
        </span>
        <button
          type="button"
          disabled={submitting || (selectedOption === "custom" && !customStrategy.trim())}
          onClick={handleApprove}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
          {selectedOption === "monitor_only"
            ? "Record Decision & Finalize Audit"
            : "Approve Strategy & Generate Drafts"}
        </button>
      </div>
    </div>
  );
}
