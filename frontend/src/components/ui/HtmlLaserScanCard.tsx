/**
 * Live HTML DOM-to-Proof Laser Scan Animation.
 * A GPU-composited vertical laser beam sweeps over raw HTML snippets,
 * illuminates matched attributes (wa.me, mailto:, form, /subpage),
 * and pops corresponding Verified Proof Chips into locked-in state.
 */
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CheckCircle2, FileText, Globe, Mail, MessageCircle, Sparkles } from "lucide-react";

export interface LaserScanLine {
  id: string;
  prefix: string;
  highlight: string;
  suffix: string;
  chipLabel: string;
  chipIcon: "whatsapp" | "email" | "form" | "subpage";
  tone: "emerald" | "amber";
}

export const DEFAULT_LASER_LINES: LaserScanLine[] = [
  {
    id: "whatsapp",
    prefix: '<a href="https://',
    highlight: "wa.me/917200041898",
    suffix: '">Chat on WhatsApp</a>',
    chipLabel: "Active WhatsApp",
    chipIcon: "whatsapp",
    tone: "emerald",
  },
  {
    id: "email",
    prefix: '<a href="',
    highlight: "mailto:exports@mohlermachine.in",
    suffix: '">Export Desk</a>',
    chipLabel: "Direct Email Found",
    chipIcon: "email",
    tone: "emerald",
  },
  {
    id: "form",
    prefix: '<form action="',
    highlight: "/book-appointment",
    suffix: '" method="post">',
    chipLabel: "Booking / Inquiry Form",
    chipIcon: "form",
    tone: "amber",
  },
  {
    id: "subpage",
    prefix: '<a href="',
    highlight: "/placements",
    suffix: '">Campus Recruitment</a>',
    chipLabel: "Subpage Proof Verified",
    chipIcon: "subpage",
    tone: "emerald",
  },
];

function renderChipIcon(icon: LaserScanLine["chipIcon"]) {
  switch (icon) {
    case "whatsapp":
      return <MessageCircle className="h-3 w-3" />;
    case "email":
      return <Mail className="h-3 w-3" />;
    case "form":
      return <FileText className="h-3 w-3" />;
    default:
      return <Globe className="h-3 w-3" />;
  }
}

interface Props {
  lines?: LaserScanLine[];
  scanning?: boolean;
  compact?: boolean;
  targetDomainLabel?: string;
}

export function HtmlLaserScanCard({
  lines = DEFAULT_LASER_LINES,
  scanning = false,
  compact = false,
  targetDomainLabel = "live-company-dom.html",
}: Props) {
  const prefersReduced = useReducedMotion();
  const [activeLineIdx, setActiveLineIdx] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    if (prefersReduced) return;
    const intervalMs = scanning ? 520 : 1250;
    const timer = window.setInterval(() => {
      setActiveLineIdx((prev) => (prev + 1) % lines.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [lines.length, scanning, prefersReduced]);

  const currentIdx = hoveredIdx ?? activeLineIdx;
  // Each code row is ~32px tall with 6px vertical gap -> pure GPU translateY (zero layout reflow)
  const laserOffsetY = currentIdx * 34 + 14;

  return (
    <div className="space-y-3">
      {/* Obsidian Raw HTML Surface with Vertical Laser Sweep */}
      <div className="relative overflow-hidden rounded-xl border border-[#232734] bg-[#0B0D12] p-3.5">
        {/* Mini Terminal Header */}
        <div className="mb-2.5 flex items-center justify-between border-b border-white/[0.06] pb-2 font-mono-code text-[10px]">
          <div className="flex items-center gap-1.5 text-slate-400">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                scanning ? "animate-pulse bg-amber-400" : "bg-emerald-400"
              }`}
            />
            <span className="truncate">{targetDomainLabel}</span>
          </div>
          <span className="text-amber-400/90">
            {scanning ? "LASER DOM SCAN · ACTIVE" : "DOM-TO-PROOF INSPECTOR"}
          </span>
        </div>

        {/* Laser Beam Overlay (GPU transform translateY) */}
        <div className="relative">
          {!prefersReduced && (
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{ y: laserOffsetY }}
              transition={{ duration: scanning ? 0.34 : 0.65, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute top-0 right-0 left-0 z-10"
            >
              <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-amber-400 to-transparent opacity-90 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
              <div className="h-5 w-full bg-gradient-to-b from-amber-400/12 to-transparent" />
            </motion.div>
          )}

          <div className="space-y-1.5 font-mono-code text-[11px] leading-relaxed">
            {lines.map((line, idx) => {
              const isLit = idx === currentIdx;
              const isScanned = prefersReduced || idx <= currentIdx;
              return (
                <div
                  key={line.id}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`relative flex items-center justify-between gap-2 rounded-lg px-2 py-1 transition-colors ${
                    isLit
                      ? "bg-amber-500/12 text-slate-100 ring-1 ring-amber-400/35"
                      : "text-slate-400 hover:bg-white/[0.03]"
                  }`}
                >
                  <div className="min-w-0 truncate">
                    <span className="mr-2 select-none text-[10px] text-slate-600">0{idx + 1}</span>
                    <span className="text-slate-400">{line.prefix}</span>
                    <span
                      className={`rounded px-1 py-0.5 font-semibold transition-colors ${
                        isLit
                          ? line.tone === "amber"
                            ? "bg-amber-400/25 text-amber-200"
                            : "bg-emerald-400/25 text-emerald-200"
                          : isScanned
                            ? "text-emerald-400/90"
                            : "text-slate-300"
                      }`}
                    >
                      {line.highlight}
                    </span>
                    <span className="text-slate-500">{line.suffix}</span>
                  </div>

                  {!compact && (
                    <span
                      className={`shrink-0 text-[10px] font-semibold transition-opacity ${
                        isLit
                          ? "text-amber-300 opacity-100"
                          : isScanned
                            ? "text-emerald-400/80 opacity-85"
                            : "opacity-0"
                      }`}
                    >
                      {isLit ? "SCANNING" : "LOCKED"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Floating Verified Proof Chips Popping In */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 font-mono-code text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
          <Sparkles className="h-3 w-3 text-amber-400" />
          Proof Chips:
        </span>
        {lines.map((line, idx) => {
          const isLit = idx === currentIdx;
          const isUnlocked = prefersReduced || idx <= currentIdx;
          return (
            <motion.button
              key={line.id}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(idx)}
              initial={false}
              animate={
                prefersReduced
                  ? { opacity: 1 }
                  : {
                      scale: isLit ? 1.04 : 1,
                      opacity: isUnlocked ? 1 : 0.45,
                    }
              }
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition-colors ${
                isLit
                  ? line.tone === "amber"
                    ? "border-amber-400/70 bg-amber-500/20 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.25)]"
                    : "border-emerald-400/70 bg-emerald-500/20 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                  : isUnlocked
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-white/10 bg-white/[0.04] text-slate-400"
              }`}
            >
              {isUnlocked ? (
                <CheckCircle2 className="h-3 w-3 text-emerald-400" />
              ) : (
                renderChipIcon(line.chipIcon)
              )}
              <span>{line.chipLabel}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
