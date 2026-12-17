import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ShieldCheck } from 'lucide-react';

interface CapabilityStamp {
  id: string;
  title: string;
  tone: 'indigo' | 'teal';
  rotate: number;
  xPct: number;
  yPct: number;
  delay: number;
}

// Irregular cross-pattern desktop layout staggered across the full drafting sheet
// with zero stamp overlap and clean center-straddling stamps for the split curtain.
const CAPABILITY_STAMPS: CapabilityStamp[] = [
  { id: 'hypothesis-compiler', title: 'Hypothesis compiler', tone: 'indigo', rotate: -5.8, xPct: 16, yPct: 20, delay: 0.06 },
  { id: 'decision-regression', title: 'Decision regression', tone: 'teal', rotate: -4.4, xPct: 84, yPct: 81, delay: 0.22 },
  { id: 'adaptive-interviews', title: 'Adaptive interviews', tone: 'teal', rotate: 4.1, xPct: 16, yPct: 80, delay: 0.38 },
  { id: 'exact-provenance', title: 'Exact source provenance', tone: 'indigo', rotate: 3.2, xPct: 84, yPct: 20, delay: 0.54 },
  { id: 'assumption-falsification', title: 'Assumption falsification', tone: 'indigo', rotate: 2.2, xPct: 40, yPct: 19, delay: 0.70 },
  { id: 'dependency-impact', title: 'Dependency impact', tone: 'teal', rotate: -3.2, xPct: 50, yPct: 83, delay: 0.86 },
  { id: 'human-approval-gate', title: 'Human approval gate', tone: 'indigo', rotate: -2.4, xPct: 50, yPct: 43, delay: 1.02 },
  { id: 'deterministic-criteria', title: 'Deterministic criteria', tone: 'indigo', rotate: -4.1, xPct: 63, yPct: 22, delay: 1.18 },
  { id: 'autonomous-experiments', title: 'Autonomous experiments', tone: 'teal', rotate: 2.6, xPct: 33, yPct: 65, delay: 1.34 },
  { id: 'historical-replay', title: 'Historical replay', tone: 'teal', rotate: 4.8, xPct: 82, yPct: 46, delay: 1.50 },
  { id: 'what-if-simulation', title: 'What-if simulation', tone: 'indigo', rotate: -3.1, xPct: 19, yPct: 47, delay: 1.66 },
  { id: 'tenant-isolation', title: 'Tenant audit firewall', tone: 'teal', rotate: 3.4, xPct: 68, yPct: 63, delay: 1.82 },
];

interface PostSignInStampRevealProps {
  onComplete: () => void;
}

const StampMark: React.FC<{
  stamp: CapabilityStamp;
  reducedMotion: boolean;
  isMobileLayout?: boolean;
}> = ({ stamp, reducedMotion, isMobileLayout = false }) => {
  const isIndigo = stamp.tone === 'indigo';
  const inkColor = isIndigo ? '#1E3A8A' : '#0F766E';
  const inkSoft = isIndigo ? 'rgba(30, 58, 138, 0.14)' : 'rgba(15, 118, 110, 0.14)';
  const inkBg = isIndigo ? 'rgba(238, 242, 255, 0.28)' : 'rgba(240, 253, 250, 0.28)';

  return (
    <motion.div
      initial={
        reducedMotion
          ? { opacity: 1, scale: 1, rotate: stamp.rotate }
          : { opacity: 0, scale: 1.42, y: -14, rotate: stamp.rotate + (stamp.rotate > 0 ? 3 : -3) }
      }
      animate={
        reducedMotion
          ? { opacity: 0.93, scale: 1, rotate: stamp.rotate }
          : {
              opacity: [0, 1, 0.93, 0.92],
              scale: [1.42, 0.95, 1.015, 1],
              y: [-14, 2, -1, 0],
              rotate: stamp.rotate,
            }
      }
      transition={
        reducedMotion
          ? { duration: 0.15 }
          : {
              delay: stamp.delay,
              duration: 0.34,
              times: [0, 0.42, 0.72, 1],
              ease: [0.16, 1, 0.3, 1],
            }
      }
      style={{
        color: inkColor,
        borderColor: inkColor,
        backgroundColor: inkBg,
        boxShadow: `0 2px 6px ${inkSoft}`,
        mixBlendMode: 'multiply',
      }}
      className={`relative select-none rounded-[5px] border-[2.5px] ${
        isMobileLayout ? 'px-2.5 py-2 w-full' : 'px-4 py-3 min-w-[238px] max-w-[274px]'
      }`}
    >
      {/* Inner double rubber-stamp perimeter ring */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[3.5px] rounded-[2px] border opacity-75"
        style={{ borderColor: inkColor }}
      />

      {/* Subtle ink impact recoil aura */}
      {!reducedMotion && (
        <motion.span
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: [0, 0.32, 0], scale: [0.88, 1.12, 1.18] }}
          transition={{ delay: stamp.delay + 0.08, duration: 0.38, ease: 'easeOut' }}
          className="pointer-events-none absolute -inset-2 rounded-lg border-2"
          style={{ borderColor: inkSoft }}
        />
      )}

      <div className="relative z-10 flex flex-col gap-0.5 sm:gap-1" style={{ filter: 'url(#fo-ink-distress)' }}>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span className="font-mono text-[12px] font-bold tracking-[0.12em] uppercase leading-none">
            VERIFIED
          </span>
        </div>

        <span
          aria-hidden="true"
          className="block h-px w-full opacity-35 my-0.5"
          style={{ backgroundColor: inkColor }}
        />

        <span
          className={`font-headline font-bold tracking-[-0.02em] leading-tight ${
            isMobileLayout ? 'text-[14px]' : 'text-[18px]'
          }`}
        >
          {stamp.title}
        </span>

        <span
          className={`font-mono font-semibold uppercase opacity-80 leading-none pt-0.5 ${
            isMobileLayout ? 'text-[12px] tracking-[-0.02em]' : 'text-[12px] tracking-[0.08em]'
          }`}
        >
          CAPABILITY AVAILABLE
        </span>
      </div>
    </motion.div>
  );
};

const DraftingSheetContent: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  return (
    <div
      className="relative w-screen h-screen overflow-hidden flex flex-col justify-between"
      style={{
        backgroundColor: '#F6F5F0',
        backgroundImage:
          'radial-gradient(circle at 22% 28%, rgba(30,58,138,0.035) 0%, transparent 48%), radial-gradient(circle at 78% 72%, rgba(15,118,110,0.035) 0%, transparent 48%), repeating-linear-gradient(0deg, rgba(15,23,42,0.015) 0px, rgba(15,23,42,0.015) 1px, transparent 1px, transparent 28px)',
      }}
    >
      {/* Registration Corner Crosshairs & Framing Rules */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 sm:inset-7 border border-[#0F172A]/10"
      >
        <span className="absolute -top-2.5 -left-2 font-mono text-[14px] text-[#0F172A]/25 select-none">+</span>
        <span className="absolute -top-2.5 -right-2 font-mono text-[14px] text-[#0F172A]/25 select-none">+</span>
        <span className="absolute -bottom-3 -left-2 font-mono text-[14px] text-[#0F172A]/25 select-none">+</span>
        <span className="absolute -bottom-3 -right-2 font-mono text-[14px] text-[#0F172A]/25 select-none">+</span>
      </div>

      {/* Top Architectural Header */}
      <div className="relative z-10 px-5 sm:px-11 pt-4 sm:pt-9 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <svg className="w-8 h-8 shrink-0" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect width="28" height="28" rx="6" fill="#0F172A" />
            <rect x="6" y="7" width="16" height="3.2" rx="1.2" fill="#FFFFFF" />
            <rect x="6" y="12.4" width="11" height="3.2" rx="1.2" fill="#A5B4FC" />
            <rect x="6" y="17.8" width="16" height="3.2" rx="1.2" fill="#4F46E5" />
          </svg>
          <div>
            <span className="block font-headline text-[18px] font-bold tracking-[-0.02em] text-[#0F172A] leading-tight">
              FounderOps
            </span>
            <span className="block font-mono text-[12px] font-semibold tracking-[0.12em] text-[#475569] uppercase">
              DECISION INTELLIGENCE
            </span>
          </div>
        </div>

        <span className="font-mono text-[12px] font-semibold tracking-[0.12em] text-[#475569] uppercase text-right">
          CAPABILITIES AVAILABLE
        </span>
      </div>

      {/* Desktop Irregular Cross-Pattern Stamp Field */}
      <div className="hidden md:block relative flex-1 w-full max-w-[1440px] mx-auto my-2">
        {CAPABILITY_STAMPS.map((stamp) => (
          <div
            key={stamp.id}
            style={{
              position: 'absolute',
              left: `${stamp.xPct}%`,
              top: `${stamp.yPct}%`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <StampMark stamp={stamp} reducedMotion={reducedMotion} />
          </div>
        ))}
      </div>

      {/* Mobile Responsive Staggered Grid */}
      <div className="md:hidden relative flex-1 px-4 py-1.5 grid grid-cols-2 gap-2 content-center">
        {CAPABILITY_STAMPS.map((stamp, idx) => (
          <div
            key={stamp.id}
            className={idx % 2 === 1 ? 'translate-y-1' : '-translate-y-0.5'}
          >
            <StampMark stamp={stamp} reducedMotion={reducedMotion} isMobileLayout />
          </div>
        ))}
      </div>

      {/* Bottom Archival Footer Line */}
      <div className="relative z-10 px-5 sm:px-11 pb-4 sm:pb-9 flex items-center justify-between gap-4">
        <span className="font-mono text-[12px] font-medium tracking-[0.12em] text-[#475569] uppercase">
          FOUNDEROPS / WORKSPACE CAPABILITIES
        </span>
        <span className="font-mono text-[12px] font-medium tracking-[0.1em] text-[#64748B] uppercase hidden sm:inline">
          AUTHORITATIVE GATES ACTIVE
        </span>
      </div>
    </div>
  );
};

export const PostSignInStampReveal: React.FC<PostSignInStampRevealProps> = ({ onComplete }) => {
  const prefersReduced = Boolean(useReducedMotion());
  const [phase, setPhase] = useState<'stamping' | 'splitting' | 'fading'>('stamping');

  useEffect(() => {
    if (prefersReduced) {
      const fadeTimer = window.setTimeout(() => setPhase('fading'), 550);
      const doneTimer = window.setTimeout(() => onComplete(), 820);
      return () => {
        window.clearTimeout(fadeTimer);
        window.clearTimeout(doneTimer);
      };
    }

    // Complete all 12 stamps by ~2.18s, settle briefly until 2.45s,
    // then center-split curtain parts cleanly until 3.25s total (strictly within 3-4 seconds).
    const splitTimer = window.setTimeout(() => setPhase('splitting'), 2450);
    const doneTimer = window.setTimeout(() => onComplete(), 3250);

    return () => {
      window.clearTimeout(splitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete, prefersReduced]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="FounderOps capabilities verified"
      className={`fixed inset-0 z-50 overflow-hidden ${
        phase === 'splitting' || phase === 'fading' ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Subtle ink paper fiber SVG displacement filter */}
      <svg
        aria-hidden="true"
        className="fixed w-px h-px opacity-0 pointer-events-none overflow-hidden"
      >
        <defs>
          <filter id="fo-ink-distress" x="-4%" y="-4%" width="108%" height="108%">
            <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="2" seed="11" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.9" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      {prefersReduced ? (
        <motion.div
          initial={{ opacity: 1 }}
          animate={{ opacity: phase === 'fading' ? 0 : 1 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="w-screen h-screen"
        >
          <DraftingSheetContent reducedMotion />
        </motion.div>
      ) : (
        <>
          {/* Left Parting Archival Curtain */}
          <motion.div
            initial={{ x: '0%' }}
            animate={{ x: phase === 'splitting' ? '-100%' : '0%' }}
            transition={{ duration: 0.76, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 left-0 w-1/2 overflow-hidden shadow-[4px_0_24px_rgba(15,23,42,0.08)]"
          >
            <DraftingSheetContent reducedMotion={false} />
          </motion.div>

          {/* Right Parting Archival Curtain */}
          <motion.div
            initial={{ x: '0%' }}
            animate={{ x: phase === 'splitting' ? '100%' : '0%' }}
            transition={{ duration: 0.76, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 right-0 w-1/2 overflow-hidden shadow-[-4px_0_24px_rgba(15,23,42,0.08)]"
          >
            <div className="-ml-[100%]">
              <DraftingSheetContent reducedMotion={false} />
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
};
