/**
 * Obsidian & Warm Alabaster Mission Launcher Box.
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
    label: "Tech / SaaS",
    prompt: "AI booking & WhatsApp automation for dental clinics in Chennai.",
  },
  {
    label: "D2C / Food",
    prompt: "Healthy millet snacks & lunch boxes for coworking spaces in Bengaluru.",
  },
  {
    label: "B2B Services",
    prompt: "Commercial deep-cleaning & pest control AMC for warehouses in Sriperumbudur.",
  },
  {
    label: "Education",
    prompt: "Tally, Excel & spoken English workshops for arts & science colleges in Madurai.",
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
    <div className="relative overflow-hidden rounded-2xl border border-[#E2E0D8] bg-white p-4 transition focus-within:border-[#0B0D12]">
      {loading && <BorderTrail />}

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0B0D12] text-amber-400">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="font-display text-xs font-bold tracking-tight text-[#111318]">
            New Mission
          </span>
        </div>
        <span className="rounded-full bg-[#F6F5F1] px-2 py-0.5 font-mono-code text-[10px] font-medium text-[#5C5F6A]">
          Real Sites Only
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => onChange(preset.prompt)}
            className="rounded-full border border-[#E2E0D8] bg-[#FAF9F5] px-2.5 py-0.5 text-[11px] font-medium text-[#5C5F6A] transition hover:border-[#0B0D12] hover:bg-[#0B0D12] hover:text-[#F6F5F1]"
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
          placeholder="Describe what you offer, who needs it, and which city..."
          className="w-full resize-none rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] p-3 text-xs leading-relaxed text-[#111318] placeholder:text-[#8A8D96] focus:border-[#0B0D12] focus:bg-white focus:outline-none"
        />

        <div className="rounded-xl border border-[#E2E0D8] bg-[#FAF9F5] p-2.5">
          <div className="mb-2 flex items-center gap-1.5 font-mono-code text-[10px] font-semibold text-[#5C5F6A] uppercase">
            <SlidersHorizontal className="h-3 w-3 text-amber-600" />
            Research Scope
          </div>
          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <label className="block">
              <div className="flex items-center justify-between font-medium text-[#111318]">
                <span>Businesses</span>
                <span className="font-mono-code font-semibold text-[#111318] tabular-nums">
                  {maxBusinesses}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                value={maxBusinesses}
                onChange={(e) => onMaxBusinessesChange(Number(e.target.value))}
                className="mt-1 w-full accent-[#0B0D12]"
              />
            </label>
            <label className="block">
              <div className="flex items-center justify-between font-medium text-[#111318]">
                <span>Max Pages</span>
                <span className="font-mono-code font-semibold text-[#111318] tabular-nums">
                  {maxPageFetches}
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={15}
                value={maxPageFetches}
                onChange={(e) => onMaxPageFetchesChange(Number(e.target.value))}
                className="mt-1 w-full accent-[#0B0D12]"
              />
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || value.trim().length < 10}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B0D12] px-4 py-2.5 font-display text-xs font-bold text-[#F6F5F1] transition hover:bg-amber-500 hover:text-[#0B0D12] disabled:cursor-not-allowed disabled:opacity-50"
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
