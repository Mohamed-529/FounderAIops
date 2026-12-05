/**
 * Obsidian & Warm Alabaster Editorial Home Page.
 * Features:
 * - Masked line-by-line editorial hero typography reveal
 * - 2.5s auto-rotating 3D visual showcase deck (distinct from Website Scanner's HTML Laser Inspector)
 * - Scroll-driven subtle depth parallax on the 3D deck
 * - Animated SVG Data-Pulse 7-Stage Pipeline Track
 * - Staggered editorial reveal on the 5 Accuracy Guarantees (strict prefers-reduced-motion guard)
 */
import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowRight, CheckCircle2, Radar, User } from "lucide-react";
import type { MissionSummary } from "../types";
import { EditorialPipelineTrack } from "../components/ui/EditorialPipelineTrack";
import { Hero3DShowcaseDeck } from "../components/ui/Hero3DShowcaseDeck";
import {
  AnimatedNumber,
  FadeInSection,
  MagneticButton,
  MaskedLineReveal,
  StaggeredGrid,
  StaggeredItem,
} from "../components/ui/MotionPrimitives";

export interface FounderProfile {
  name: string;
  productName: string;
}

interface Props {
  profile: FounderProfile;
  onUpdateProfile: (next: FounderProfile) => void;
  missions: MissionSummary[];
  onOpenWorkbench: (missionId?: string) => void;
  onOpenProbe: () => void;
}

const GUARANTEES = [
  {
    num: "01",
    title: "Real Businesses Only",
    desc: "Directories (Practo, Justdial, Aajjo, IndiaMART, Swiggy, Shiksha) and demo subdomains are blocked before fetching.",
  },
  {
    num: "02",
    title: "Exact Quote Provenance",
    desc: "Every claim links to the inspected URL and passes verbatim substring or raw HTML attribute verification.",
  },
  {
    num: "03",
    title: "Honest Disqualifications",
    desc: "Wrong-city, marketplace, or already-automated targets are strictly disqualified—missing data is marked for manual check.",
  },
  {
    num: "04",
    title: "Evidence-Led Strategy",
    desc: "The Human Decision Checkpoint presents counterfactual angles grounded in patterns observed in that exact run.",
  },
  {
    num: "05",
    title: "Draft-Only Outreach",
    desc: "Emails reflect your approved strategy, respect verified website signals, and wait for you to copy and send.",
  },
];

export function OverviewPage({
  profile,
  onUpdateProfile,
  missions,
  onOpenWorkbench,
  onOpenProbe,
}: Props) {
  const prefersReduced = useReducedMotion();
  const heroRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const deckParallaxY = useTransform(scrollYProgress, [0, 1], [0, -18]);

  const totalLeads = missions.reduce((sum, m) => sum + m.leads_count, 0);
  const totalDrafts = missions.reduce((sum, m) => sum + m.drafts_count, 0);
  const latestMission = missions[0];

  return (
    <div className="space-y-16 pb-16">
      {/* SECTION 1: Full-Width Asymmetric Obsidian Hero */}
      <div
        ref={heroRef}
        className="overflow-hidden rounded-3xl border border-[#232734] bg-[#0B0D12] text-[#F6F5F1] shadow-xl"
      >
        <div className="grid gap-8 p-7 md:p-10 lg:grid-cols-12 lg:items-center lg:gap-10">
          {/* Left Column: Masked Editorial Display Headline & Mission Launch Bar */}
          <div className="lg:col-span-7">
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-slate-300"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Executive Signal-to-Decision Command Center
            </motion.div>

            <h1 className="font-editorial mt-5 text-4xl leading-[1.06] font-normal tracking-tight text-[#F6F5F1] sm:text-5xl lg:text-[56px]">
              <MaskedLineReveal
                delay={0.05}
                lines={[
                  <span key="l1">Turn live websites into</span>,
                  <span key="l2">
                    verified <span className="italic text-amber-400">founder decisions.</span>
                  </span>,
                ]}
              />
            </h1>

            <motion.p
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300"
            >
              Built for every founder—SaaS, agency, manufacturing, D2C, or B2B ops. FounderOps
              inspects 5–8 official business websites directly from raw HTML, traps unverified AI
              claims, pauses for your strategy choice, and drafts citation-backed outreach.
            </motion.p>

            {/* Instant Mission Launch & Founder Personalization Bar */}
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="mt-7 rounded-2xl border border-[#232734] bg-[#12151E] p-2.5"
            >
              <div className="grid gap-2 sm:grid-cols-12">
                <div className="flex items-center gap-2 rounded-xl border border-white/5 bg-[#0B0D12] px-3 py-2.5 sm:col-span-4">
                  <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
                    placeholder="Your name"
                    aria-label="Founder name"
                    className="w-full bg-transparent text-xs font-medium text-[#F6F5F1] placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-white/5 bg-[#0B0D12] px-3 py-2.5 sm:col-span-4">
                  <input
                    type="text"
                    value={profile.productName}
                    onChange={(e) => onUpdateProfile({ ...profile, productName: e.target.value })}
                    placeholder="Company / product"
                    aria-label="Product name"
                    className="w-full bg-transparent text-xs font-medium text-[#F6F5F1] placeholder:text-slate-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <MagneticButton
                    type="button"
                    onClick={() => onOpenWorkbench(latestMission?.mission_id)}
                    className="inline-flex h-full w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-[#0B0D12] transition-colors hover:bg-amber-400"
                  >
                    {latestMission ? "Open Workspace" : "Launch Mission"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </MagneticButton>
                </div>
              </div>
            </motion.div>

            {/* Secondary Action + Live Numbers */}
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <button
                type="button"
                onClick={onOpenProbe}
                className="inline-flex items-center gap-1.5 font-semibold text-emerald-400 transition hover:text-emerald-300"
              >
                <Radar className="h-3.5 w-3.5" />
                Open Website Scanner
              </button>
              <span className="text-slate-700">|</span>
              <span>
                <strong className="font-display text-sm text-[#F6F5F1]">
                  <AnimatedNumber value={missions.length} />
                </strong>{" "}
                missions
              </span>
              <span>
                <strong className="font-display text-sm text-[#F6F5F1]">
                  <AnimatedNumber value={totalLeads} />
                </strong>{" "}
                verified sites
              </span>
              <span>
                <strong className="font-display text-sm text-emerald-400">
                  <AnimatedNumber value={totalDrafts} />
                </strong>{" "}
                cited drafts
              </span>
            </div>
          </div>

          {/* Right Column: 2.5s Auto-Rotating 3D Visual Card Deck */}
          <motion.div
            style={prefersReduced ? undefined : { y: deckParallaxY }}
            className="lg:col-span-5"
          >
            <Hero3DShowcaseDeck />
          </motion.div>
        </div>
      </div>

      {/* SECTION 2: Interactive 7-Stage Pipeline Track with SVG Data-Pulse Beam */}
      <FadeInSection delay={0.06} className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E0D8] pb-4">
          <div>
            <span className="font-mono-code text-[11px] font-semibold tracking-wider text-amber-700 uppercase">
              7-Stage Execution Track
            </span>
            <h2 className="font-editorial mt-1 text-3xl font-normal tracking-tight text-[#111318]">
              Every stage audited before a single email is drafted.
            </h2>
          </div>
          <p className="text-xs text-[#5C5F6A]">
            Select any stage to trace the data pulse across the Decision Gate into verified drafts.
          </p>
        </div>

        <EditorialPipelineTrack />
      </FadeInSection>

      {/* SECTION 3: 5 Accuracy Guarantees (Staggered Editorial Hairline Columns) */}
      <section className="border-t border-[#E2E0D8] pt-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono-code text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
              Precision Over Volume
            </span>
            <h2 className="font-editorial mt-1 text-3xl font-normal tracking-tight text-[#111318]">
              Five guarantees enforced in code on every mission.
            </h2>
          </div>
        </div>

        <StaggeredGrid className="grid gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-5">
          {GUARANTEES.map((item) => (
            <StaggeredItem
              key={item.num}
              className="cursor-glow rounded-2xl border border-[#E2E0D8] bg-white p-4 transition-colors hover:border-[#0B0D12]/40"
            >
              <div className="relative z-10 flex items-center justify-between">
                <span className="font-mono-code text-[11px] font-semibold text-[#8A8D96]">
                  {item.num}
                </span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <h3 className="font-display relative z-10 mt-2.5 text-sm font-bold text-[#111318]">
                {item.title}
              </h3>
              <p className="relative z-10 mt-1.5 text-xs leading-relaxed text-[#5C5F6A]">
                {item.desc}
              </p>
            </StaggeredItem>
          ))}
        </StaggeredGrid>
      </section>
    </div>
  );
}
