/**
 * Kokonut UI-inspired Mission Command Box.
 * Clean elevated mission composer with quick market presets and simple scope sliders.
 */
import { ArrowUpRight, Loader2, SlidersHorizontal, Sparkles } from "lucide-react";
import { BorderTrail } from "./MotionPrimitives";

interface Props {
  value: string;
  onChange: (val: string) => void;
  maxBusinesses: number;
  onMaxBusinessesChange: (val: number) => void;
  maxPageFetches: number;
  onMaxPageFetchesChange: (val: number) => void;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  compact?: boolean;
}

const PRESETS = [
  {
    label: "Chennai Clinics",
    prompt:
      "I build custom AI booking and WhatsApp automation for multi-specialty clinics. Find 5 real clinics in Chennai that might be relevant prospects.",
  },
  {
    label: "Bengaluru Dental",
    prompt:
      "I build automated WhatsApp appointment reminders and booking workflows for dental clinics. Find 5 real dental practices in Bengaluru.",
  },
  {
    label: "Mumbai Physio",
    prompt:
      "I build patient intake and online scheduling tools for physiotherapy centers. Find 5 real physiotherapy clinics in Mumbai.",
  },
];

export function KokonutPromptBox({
  value,
  onChange,
  maxBusinesses,
  onMaxBusinessesChange,
  maxPageFetches,
  onMaxPageFetchesChange,
  loading,
  onSubmit,
  compact = false,
}: Props) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs transition-shadow focus-within:border-indigo-400 focus-within:shadow-sm">
      {loading && <BorderTrail size={110} />}

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-bold tracking-tight text-slate-950">New Mission</span>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
          Real Sites Only
        </span>
      </div>

      {/* Quick Presets */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => onChange(preset.prompt)}
            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="mt-3 space-y-3">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={compact ? 3 : 4}
          required
          placeholder="Describe your product, ideal business type, and target city..."
          className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
        />

        {/* Scope Sliders */}
        <div className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-2.5">
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
            <SlidersHorizontal className="h-3 w-3 text-indigo-600" />
            Research Scope
          </div>
          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <label className="block">
              <div className="flex items-center justify-between font-medium text-slate-700">
                <span>Businesses</span>
                <span className="font-semibold text-indigo-700 tabular-nums">{maxBusinesses}</span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                value={maxBusinesses}
                onChange={(e) => onMaxBusinessesChange(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>
            <label className="block">
              <div className="flex items-center justify-between font-medium text-slate-700">
                <span>Max Pages</span>
                <span className="font-semibold text-indigo-700 tabular-nums">{maxPageFetches}</span>
              </div>
              <input
                type="range"
                min={4}
                max={15}
                value={maxPageFetches}
                onChange={(e) => onMaxPageFetchesChange(Number(e.target.value))}
                className="mt-1 w-full accent-indigo-600"
              />
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || value.trim().length < 10}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Researching Websites...
            </>
          ) : (
            <>
              Research Prospects
              <ArrowUpRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
