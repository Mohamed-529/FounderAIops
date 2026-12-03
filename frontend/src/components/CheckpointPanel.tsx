import { useState } from "react";
import { Check, Compass, Hand, Loader2, Play, Sparkles } from "lucide-react";
import { humanizeProse } from "../lib/labels";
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
    <div className="rounded-2xl border border-indigo-200/90 bg-white p-6 shadow-2xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Hand className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-slate-950">
              Your Strategy Decision
            </h2>
            <p className="text-xs text-slate-500">
              Review what we found across these websites and pick how you want to position your outreach.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          {selectedLeadIds.length} prospect{selectedLeadIds.length === 1 ? "" : "s"} selected
        </span>
      </div>

      {/* Patterns & Trade-Offs */}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Compass className="h-3.5 w-3.5 text-indigo-600" />
            Patterns Found in This Run
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
            {checkpoint.observed_run_patterns.map((p, idx) => (
              <li key={idx}>{humanizeProse(p)}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            Key Trade-Offs to Weigh
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
            {checkpoint.strategic_tensions.map((t, idx) => (
              <li key={idx}>{humanizeProse(t)}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Positioning Options */}
      <div className="mt-5">
        <label className="mb-2.5 block text-xs font-semibold text-slate-700">
          Choose Your Positioning Angle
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
                          ? "Early Hypothesis"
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

                  <div className="text-xs font-bold leading-snug text-slate-950">{opt.label}</div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {humanizeProse(opt.positioning_angle)}
                  </p>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5 text-[11px]">
                  <div className="font-semibold text-indigo-700">
                    Best for: {humanizeProse(opt.target_segment)}
                  </div>
                  {opt.trade_off_risks.length > 0 && (
                    <div className="text-slate-500">
                      Watch out: {humanizeProse(opt.trade_off_risks[0])}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom & Monitor-Only */}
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
            <span className="text-xs font-semibold">Write Your Own Angle</span>
            <span className="mt-0.5 text-[11px] opacity-75">
              Use a custom positioning message for your email drafts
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
            <span className="text-xs font-semibold">Research Only (Skip Drafts)</span>
            <span className="mt-0.5 text-[11px] opacity-75">
              Save the verified prospect report without drafting emails
            </span>
          </button>
        </div>

        {selectedOption === "custom" && (
          <textarea
            value={customStrategy}
            onChange={(e) => setCustomStrategy(e.target.value)}
            rows={2}
            placeholder="Describe your exact positioning angle (e.g., Offer a 7-day WhatsApp missed-call triage pilot alongside existing reception)..."
            className="mt-3 w-full rounded-xl border border-indigo-300 p-3 text-xs focus:border-indigo-500 focus:outline-none"
          />
        )}

        <div className="mt-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
            Optional Tone &amp; Guidance Notes
          </label>
          <input
            type="text"
            value={founderNotes}
            onChange={(e) => setFounderNotes(e.target.value)}
            placeholder="e.g., Keep outreach under 90 words, zero hard sell, reference only verified website facts."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Footer */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <span className="text-[11px] text-slate-500">
          {existingDecision
            ? "You can switch angles anytime and regenerate fresh email drafts."
            : "Nothing is ever sent automatically — you always review and copy drafts yourself."}
        </span>
        <button
          type="button"
          disabled={submitting || (selectedOption === "custom" && !customStrategy.trim())}
          onClick={handleApprove}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
          {selectedOption === "monitor_only"
            ? "Save Research Report"
            : "Approve & Write Email Drafts"}
        </button>
      </div>
    </div>
  );
}
