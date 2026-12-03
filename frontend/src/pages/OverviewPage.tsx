/**
 * Editorial SaaS Home / Overview Page.
 * Clean alternating whitespace rhythm (no box-in-box clutter), personalized Founder Identity onboarding,
 * interactive 7-step workflow, and direct entry into Workspace or Website Scanner.
 */
import { ArrowRight, CheckCircle2, Radar, User } from "lucide-react";
import type { MissionSummary } from "../types";
import { AnimePipelineSvg } from "../components/ui/AnimePipelineSvg";
import { AnimatedNumber, FadeInSection, TextEffect } from "../components/ui/MotionPrimitives";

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
    desc: "Directories like Practo, Justdial, MyUpchar, job boards, and Top-10 articles are automatically filtered out before research starts.",
  },
  {
    num: "02",
    title: "Every Fact Verified Against Live Pages",
    desc: "Each claim links directly to the page inspected and passes exact text or website-feature verification. Unsupported guesses are blocked.",
  },
  {
    num: "03",
    title: "Honest Disqualifications",
    desc: "Businesses already using WhatsApp and online booking are clearly flagged. Sites with hidden details are marked for manual check—never guessed.",
  },
  {
    num: "04",
    title: "Strategy Checkpoint Before Writing",
    desc: "The run pauses with patterns found in that exact market so you choose the angle and edit the prospect list before any email is drafted.",
  },
  {
    num: "05",
    title: "Copy-Ready Drafts, Never Auto-Spam",
    desc: "Every email cites only verified facts from that business's website and waits for your review before you copy and send.",
  },
];

export function OverviewPage({
  profile,
  onUpdateProfile,
  missions,
  onOpenWorkbench,
  onOpenProbe,
}: Props) {
  const totalLeads = missions.reduce((sum, m) => sum + m.leads_count, 0);
  const totalDrafts = missions.reduce((sum, m) => sum + m.drafts_count, 0);
  const latestMission = missions[0];

  return (
    <div className="space-y-14 pb-12">
      {/* Section 1: Open Editorial Hero */}
      <FadeInSection className="pt-4 md:pt-8">
        <div className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-medium text-slate-600 shadow-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Evidence-first customer discovery for founders
          </div>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
            <TextEffect>Find real prospects, verify every fact, decide before you write.</TextEffect>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
            Built for every founder—tech or non-tech. FounderOps inspects 5–8 real business websites
            at a time, verifies facts and direct reachability channels, pauses for your positioning
            decision, and drafts honest outreach anchored in clickable proof.
          </p>

          {/* Personalized Founder Identity Bar (Live Interactive State) */}
          <div className="mx-auto mt-7 flex max-w-xl flex-col items-stretch gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-sm sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
              <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                type="text"
                value={profile.name}
                onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
                placeholder="Your name (e.g., Mohamed)"
                aria-label="Founder name"
                className="w-full bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <div className="flex flex-1 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
              <input
                type="text"
                value={profile.productName}
                onChange={(e) => onUpdateProfile({ ...profile, productName: e.target.value })}
                placeholder="Your company or product (e.g., GreenBox / FlowAI)"
                aria-label="Product name"
                className="w-full bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => onOpenWorkbench(latestMission?.mission_id)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-600"
            >
              {latestMission ? "Open Workspace" : "Start Mission"}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-5 text-xs text-slate-500">
            <button
              type="button"
              onClick={onOpenProbe}
              className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <Radar className="h-3.5 w-3.5" />
              Try Instant Website Scanner
            </button>
            <span className="text-slate-300">·</span>
            <span>
              <strong className="text-slate-900">
                <AnimatedNumber value={missions.length} />
              </strong>{" "}
              saved mission{missions.length === 1 ? "" : "s"}
            </span>
            <span className="text-slate-300">·</span>
            <span>
              <strong className="text-slate-900">
                <AnimatedNumber value={totalLeads} />
              </strong>{" "}
              businesses verified
            </span>
            <span className="text-slate-300">·</span>
            <span>
              <strong className="text-slate-900">
                <AnimatedNumber value={totalDrafts} />
              </strong>{" "}
              grounded drafts
            </span>
          </div>
        </div>
      </FadeInSection>

      {/* Section 2: Clean Spatial Workflow (Hairline Editorial Band, No Heavy Outer Card Stack) */}
      <FadeInSection delay={0.08} className="border-t border-slate-200/80 pt-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-indigo-600">How FounderOps Works</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950">
              From raw market search to your strategic decision in 7 transparent steps
            </h2>
          </div>
          <p className="text-xs text-slate-500">Click any step below to see what goes in and out.</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <AnimePipelineSvg interactive />
        </div>
      </FadeInSection>

      {/* Section 3: Airy Editorial 5 Guarantees Grid */}
      <FadeInSection delay={0.14} className="border-t border-slate-200/80 pt-10">
        <div className="mb-6 max-w-2xl">
          <p className="text-xs font-semibold text-emerald-700">Precision Over Volume</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950">
            Built to give founders accurate answers, not bulk unverified lists
          </h2>
        </div>

        <div className="grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {GUARANTEES.map((item) => (
            <div key={item.num} className="space-y-1.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
              </div>
              <p className="pl-6 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </FadeInSection>
    </div>
  );
}
