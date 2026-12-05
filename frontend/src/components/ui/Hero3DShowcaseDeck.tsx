/**
 * 3D Layered Auto-Rotating Visual Card Deck for the Home Hero.
 * Rotates automatically every 2.5 seconds one by one (pauses on hover, clickable navigation),
 * showcasing 4 visual mini-widgets distinct from the Website Scanner page.
 * 100% GPU-composited (transform & opacity) with prefers-reduced-motion support.
 */
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Building2,
  CheckCircle2,
  Factory,
  GraduationCap,
  Hand,
  Mail,
  MessageCircle,
  Pause,
  Play,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  Store,
  XCircle,
} from "lucide-react";

const ROTATE_MS = 2500;

interface DeckCard {
  id: string;
  num: string;
  tag: string;
  title: string;
  accent: "emerald" | "amber";
}

const DECK_CARDS: DeckCard[] = [
  {
    id: "shield",
    num: "01",
    tag: "Directory Filter",
    title: "Real Companies Only",
    accent: "emerald",
  },
  {
    id: "provenance",
    num: "02",
    tag: "Provenance Gate",
    title: "Zero Hallucination Trap",
    accent: "emerald",
  },
  {
    id: "checkpoint",
    num: "03",
    tag: "Human Stop-Gate",
    title: "Founder Decision Pause",
    accent: "amber",
  },
  {
    id: "universal",
    num: "04",
    tag: "Every Vertical",
    title: "IT & Non-IT Ready",
    accent: "emerald",
  },
];

function VisualCardBody({ cardId }: { cardId: string }) {
  if (cardId === "shield") {
    return (
      <div className="space-y-3">
        {/* Blocked Row */}
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/[0.07] p-3">
          <div className="flex items-center justify-between text-[10px] font-semibold tracking-wider text-rose-300 uppercase">
            <span className="inline-flex items-center gap-1.5">
              <ShieldBan className="h-3.5 w-3.5 text-rose-400" />
              Blocked Before Crawl
            </span>
            <span className="font-mono-code">3 Rejected</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["justdial.com", "indiamart.com", "aajjo.com"].map((domain) => (
              <span
                key={domain}
                className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-[#0B0D12]/80 px-2 py-1 font-mono-code text-[10.5px] text-rose-300/90 line-through decoration-rose-400/80"
              >
                <XCircle className="h-3 w-3 shrink-0 text-rose-400" />
                {domain}
              </span>
            ))}
          </div>
        </div>

        {/* Visual Funnel Divider */}
        <div className="flex items-center justify-center gap-2 text-[10px] font-mono-code text-emerald-400">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-emerald-500/50" />
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-semibold">
            VERIFIED OFFICIAL DOMAINS
          </span>
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-emerald-500/50" />
        </div>

        {/* Passed Real Companies */}
        <div className="grid grid-cols-2 gap-2">
          {[
            { name: "Vel Machines", domain: "velmachines.com", tag: "Factory" },
            { name: "Palkalai Dental", domain: "palkalaidental.com", tag: "Clinic" },
          ].map((biz) => (
            <div
              key={biz.domain}
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] p-2.5"
            >
              <div className="flex items-center justify-between gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span className="rounded bg-[#0B0D12]/70 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-300">
                  {biz.tag}
                </span>
              </div>
              <div className="mt-1.5 font-display text-xs font-bold text-[#F6F5F1]">{biz.name}</div>
              <div className="truncate font-mono-code text-[10px] text-slate-400">{biz.domain}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (cardId === "provenance") {
    return (
      <div className="space-y-3">
        {/* Top Accuracy Gauge Strip */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono-code text-[10px] font-semibold text-emerald-300 uppercase">
                Verified Match
              </span>
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-[#F6F5F1]">100%</div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0D12]">
              <div className="h-full w-full rounded-full bg-emerald-400" />
            </div>
          </div>

          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono-code text-[10px] font-semibold text-rose-300 uppercase">
                Claims Trapped
              </span>
              <ShieldAlert className="h-4 w-4 text-rose-400" />
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-[#F6F5F1]">0 Leaks</div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0D12]">
              <div className="h-full w-1/3 rounded-full bg-rose-400" />
            </div>
          </div>
        </div>

        {/* Visual Split Comparison Chips */}
        <div className="space-y-2 rounded-xl border border-white/10 bg-[#0B0D12] p-3">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate font-mono-code text-[10.5px] text-emerald-200">
                &ldquo;29 years · Singanallur, Coimbatore&rdquo;
              </span>
            </div>
            <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono-code text-[9.5px] font-bold text-emerald-300">
              LOCKED
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span className="truncate font-mono-code text-[10.5px] text-rose-200 line-through">
                &ldquo;Missed 40% afternoon inquiries&rdquo;
              </span>
            </div>
            <span className="shrink-0 rounded bg-rose-500/20 px-1.5 py-0.5 font-mono-code text-[9.5px] font-bold text-rose-300">
              BLOCKED
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (cardId === "checkpoint") {
    return (
      <div className="space-y-3">
        {/* Amber Stop-Gate Beacon */}
        <div className="flex items-center justify-between rounded-xl border border-amber-500/40 bg-amber-500/12 px-3 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400 text-[#0B0D12]">
              <Hand className="h-4 w-4" />
            </span>
            <div>
              <div className="font-mono-code text-[9.5px] font-bold tracking-wider text-amber-300 uppercase">
                Workflow Paused
              </div>
              <div className="font-display text-xs font-bold text-[#F6F5F1]">
                Approve Angle Before Drafting
              </div>
            </div>
          </div>
          <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-mono-code text-[10px] font-bold text-amber-300">
            STAGE 05
          </span>
        </div>

        {/* Visual Counterfactual Risk Meter Comparison */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-emerald-400/45 bg-[#0B0D12] p-3 ring-1 ring-emerald-400/20">
            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9.5px] font-bold text-emerald-300 uppercase">
              Recommended
            </span>
            <div className="mt-2 font-display text-xs font-bold text-[#F6F5F1]">
              Direct Catalog &amp; RFQ Audit
            </div>
            <div className="mt-2.5">
              <div className="flex justify-between text-[9.5px] text-slate-400">
                <span>Risk</span>
                <span className="text-emerald-300">Low</span>
              </div>
              <div className="mt-1 grid grid-cols-3 gap-1">
                <span className="h-1.5 rounded-full bg-emerald-400" />
                <span className="h-1.5 rounded-full bg-white/10" />
                <span className="h-1.5 rounded-full bg-white/10" />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0B0D12]/80 p-3">
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[9.5px] font-bold text-amber-300 uppercase">
              Alternative
            </span>
            <div className="mt-2 font-display text-xs font-bold text-slate-200">
              Export Buyer Conversion
            </div>
            <div className="mt-2.5">
              <div className="flex justify-between text-[9.5px] text-slate-400">
                <span>Risk</span>
                <span className="text-amber-300">Medium</span>
              </div>
              <div className="mt-1 grid grid-cols-3 gap-1">
                <span className="h-1.5 rounded-full bg-amber-400" />
                <span className="h-1.5 rounded-full bg-amber-400" />
                <span className="h-1.5 rounded-full bg-white/10" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Card 04: Multi-Industry Universal Engine
  const verticals = [
    { icon: Sparkles, title: "Tech & SaaS", badge: "WhatsApp / Booking", tone: "text-amber-300" },
    { icon: Factory, title: "Manufacturing", badge: "Direct Email / RFQ", tone: "text-emerald-300" },
    { icon: Store, title: "D2C & Food", badge: "Bulk Inquiry Form", tone: "text-emerald-300" },
    { icon: GraduationCap, title: "EdTech & B2B", badge: "Placement Subpage", tone: "text-amber-300" },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {verticals.map((v) => {
          const Icon = v.icon;
          return (
            <div
              key={v.title}
              className="rounded-xl border border-white/10 bg-[#0B0D12] p-2.5"
            >
              <div className="flex items-center gap-1.5">
                <Icon className={`h-3.5 w-3.5 ${v.tone}`} />
                <span className="font-display text-xs font-bold text-[#F6F5F1]">{v.title}</span>
              </div>
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono-code text-[9.5px] text-slate-300">
                <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" />
                {v.badge}
              </div>
            </div>
          );
        })}
      </div>

      {/* Universal Reachability Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] px-3 py-2 text-[10.5px] text-emerald-200">
        <span className="inline-flex items-center gap-1 font-semibold">
          <Building2 className="h-3.5 w-3.5 text-emerald-400" />
          Dynamic Industry Signals
        </span>
        <span className="inline-flex items-center gap-2 font-mono-code text-[10px] text-slate-300">
          <Mail className="h-3 w-3 text-amber-400" />
          <MessageCircle className="h-3 w-3 text-emerald-400" />
          Zero Fixed Templates
        </span>
      </div>
    </div>
  );
}

export function Hero3DShowcaseDeck() {
  const prefersReduced = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (prefersReduced || paused) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % DECK_CARDS.length);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [paused, prefersReduced]);

  const currentCard = DECK_CARDS[activeIdx];
  const nextCard1 = DECK_CARDS[(activeIdx + 1) % DECK_CARDS.length];
  const nextCard2 = DECK_CARDS[(activeIdx + 2) % DECK_CARDS.length];

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative select-none"
      style={{ perspective: 1200 }}
    >
      {/* Top Deck Telemetry Header */}
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          <span className="font-mono-code text-[10.5px] font-semibold tracking-wider text-slate-300 uppercase">
            Live Engine Deck · 0{activeIdx + 1} / 0{DECK_CARDS.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 font-mono-code text-[10px] text-slate-300 transition hover:border-amber-400/40 hover:text-white"
          aria-label={paused ? "Resume 2.5s auto rotation" : "Pause 2.5s auto rotation"}
        >
          {paused ? <Play className="h-2.5 w-2.5 text-amber-400" /> : <Pause className="h-2.5 w-2.5 text-emerald-400" />}
          {paused ? "Paused" : "Auto · 2.5s"}
        </button>
      </div>

      {/* 3D Layered Perspective Card Stack */}
      <div className="relative h-[308px] w-full">
        {/* Depth Layer 3 (Back Card) */}
        <motion.div
          key={`back2-${nextCard2.id}`}
          aria-hidden="true"
          animate={
            prefersReduced
              ? { opacity: 0.25 }
              : {
                  y: 22,
                  scale: 0.88,
                  rotateX: -4,
                  rotateY: 6,
                  opacity: 0.35,
                }
          }
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-x-3 top-0 h-[276px] rounded-2xl border border-[#232734] bg-[#12151E]"
        />

        {/* Depth Layer 2 (Middle Preview Card) */}
        <motion.div
          key={`back1-${nextCard1.id}`}
          aria-hidden="true"
          animate={
            prefersReduced
              ? { opacity: 0.5 }
              : {
                  y: 11,
                  scale: 0.94,
                  rotateX: -2,
                  rotateY: 3,
                  opacity: 0.65,
                }
          }
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-x-1.5 top-0 h-[276px] rounded-2xl border border-[#2C3142] bg-[#151925] shadow-lg"
        />

        {/* Depth Layer 1 (Active Interactive 3D Front Card) */}
        <AnimatePresence mode="popLayout">
          <motion.div
            key={currentCard.id}
            initial={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: 24, scale: 0.93, rotateY: -12, rotateX: 5 }
            }
            animate={
              prefersReduced
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1, rotateY: 0, rotateX: 0 }
            }
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: -18, scale: 0.92, rotateY: 14, rotateX: -5 }
            }
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformStyle: "preserve-3d" }}
            className="absolute inset-x-0 top-0 flex h-[280px] flex-col justify-between overflow-hidden rounded-2xl border border-[#2E3446] bg-gradient-to-br from-[#161B28] via-[#12151E] to-[#0D1017] p-5 shadow-2xl"
          >
            {/* Subtle Ambient Top Edge Glow */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
                currentCard.accent === "amber"
                  ? "bg-gradient-to-r from-transparent via-amber-400 to-transparent"
                  : "bg-gradient-to-r from-transparent via-emerald-400 to-transparent"
              }`}
            />

            {/* Card Title Bar */}
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`rounded-lg px-2 py-0.5 font-mono-code text-[10px] font-bold ${
                    currentCard.accent === "amber"
                      ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/35"
                      : "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/35"
                  }`}
                >
                  {currentCard.num}
                </span>
                <span className="font-display text-sm font-bold text-[#F6F5F1]">
                  {currentCard.title}
                </span>
              </div>
              <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 font-mono-code text-[10px] text-slate-300">
                {currentCard.tag}
              </span>
            </div>

            {/* Visual Mini-Widget Body */}
            <div className="my-auto pt-2.5">
              <VisualCardBody cardId={currentCard.id} />
            </div>

            {/* Live 2.5s Progress Sweep Bar */}
            <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
              {!prefersReduced && !paused ? (
                <motion.div
                  key={`timer-${activeIdx}`}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: ROTATE_MS / 1000, ease: "linear" }}
                  style={{ transformOrigin: "left" }}
                  className={`h-full w-full ${
                    currentCard.accent === "amber" ? "bg-amber-400" : "bg-emerald-400"
                  }`}
                />
              ) : (
                <div
                  className={`h-full w-full ${
                    currentCard.accent === "amber" ? "bg-amber-400/60" : "bg-emerald-400/60"
                  }`}
                />
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Clickable 4-Card Selector Pills */}
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {DECK_CARDS.map((card, i) => {
          const isActive = i === activeIdx;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setActiveIdx(i)}
              className={`rounded-lg border px-2 py-1.5 text-left transition ${
                isActive
                  ? card.accent === "amber"
                    ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                    : "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
                  : "border-white/[0.07] bg-[#12151E]/80 text-slate-400 hover:border-white/20 hover:text-slate-200"
              }`}
            >
              <div className="font-mono-code text-[9.5px] font-bold opacity-75">{card.num}</div>
              <div className="truncate text-[10.5px] font-semibold">{card.tag}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
