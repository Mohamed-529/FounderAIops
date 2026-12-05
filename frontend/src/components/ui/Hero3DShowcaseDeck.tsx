/**
 * Minimalist Editorial Photo-Motion Reel for the Home Hero.
 * Cycles 4 bespoke Obsidian & Amber/Emerald studio photographs every 2.5 seconds
 * with living Ken Burns motion, subtle glass light-sheen sweep, and curated words.
 * Zero card-UI chrome, zero timers, zero card numbers — strict prefers-reduced-motion support.
 */
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

const ROTATE_MS = 2500;

interface EditorialSlide {
  id: string;
  image: string;
  alt: string;
  headline: string;
  accentWord: string;
  caption: string;
  kenBurnsFrom: { scale: number; x: string; y: string };
  kenBurnsTo: { scale: number; x: string; y: string };
}

const SLIDES: EditorialSlide[] = [
  {
    id: "real-companies",
    image: "/hero/hero-1.jpg",
    alt: "Obsidian prism refracting emerald light onto luminous amber spheres",
    headline: "Real companies.",
    accentWord: "Zero noisy directories.",
    caption: "Filters out marketplaces and listicles before a single page is read.",
    kenBurnsFrom: { scale: 1.04, x: "-1%", y: "0%" },
    kenBurnsTo: { scale: 1.12, x: "1.5%", y: "-1%" },
  },
  {
    id: "verified-proof",
    image: "/hero/hero-2.jpg",
    alt: "Optical lens focusing emerald and amber light onto layered glass",
    headline: "Every fact verified.",
    accentWord: "Never guessed.",
    caption: "Each insight locks directly to live HTML and verbatim website quotes.",
    kenBurnsFrom: { scale: 1.08, x: "1%", y: "-1%" },
    kenBurnsTo: { scale: 1.02, x: "-1%", y: "1%" },
  },
  {
    id: "founder-call",
    image: "/hero/hero-3.jpg",
    alt: "Luminous amber sphere balanced on an obsidian monolith",
    headline: "AI pauses here.",
    accentWord: "Founders make the call.",
    caption: "Weigh real positioning trade-offs before a single draft is written.",
    kenBurnsFrom: { scale: 1.03, x: "0%", y: "1%" },
    kenBurnsTo: { scale: 1.11, x: "0%", y: "-1.5%" },
  },
  {
    id: "every-founder",
    image: "/hero/hero-4.jpg",
    alt: "Floating gold, emerald, smoked glass, and alabaster geometric sculptures",
    headline: "Built for every founder.",
    accentWord: "Every industry.",
    caption: "Adapts naturally across SaaS, manufacturing, D2C, education, and B2B.",
    kenBurnsFrom: { scale: 1.06, x: "-1.5%", y: "0.5%" },
    kenBurnsTo: { scale: 1.13, x: "1%", y: "-1%" },
  },
  {
    id: "grounded-outreach",
    image: "/hero/hero-5.jpg",
    alt: "Sculpted gold nib tracing glowing emerald and amber light threads onto dark glass",
    headline: "Citation-backed outreach.",
    accentWord: "Drafted, never spammed.",
    caption: "Every email cites verified website evidence and waits for your sign-off.",
    kenBurnsFrom: { scale: 1.05, x: "1%", y: "1%" },
    kenBurnsTo: { scale: 1.13, x: "-1%", y: "-1%" },
  },
  {
    id: "five-guarantees",
    image: "/hero/hero-6.jpg",
    alt: "Five emerald smoked glass monoliths casting parallel luminous reflections on slate",
    headline: "Five guarantees.",
    accentWord: "Proven on every run.",
    caption: "Real entities, exact quotes, honest skips, and auditable strategy.",
    kenBurnsFrom: { scale: 1.03, x: "0%", y: "0.5%" },
    kenBurnsTo: { scale: 1.1, x: "0%", y: "-1%" },
  },
];

export function Hero3DShowcaseDeck() {
  const prefersReduced = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);
  const [hovered, setHovered] = useState(false);

  // Preload all 4 studio photographs so every 2.5s swap is seamless and instant
  useEffect(() => {
    SLIDES.forEach((s) => {
      const img = new Image();
      img.src = s.image;
    });
  }, []);

  useEffect(() => {
    if (prefersReduced || hovered) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SLIDES.length);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [hovered, prefersReduced]);

  const slide = SLIDES[activeIdx];

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => setActiveIdx((prev) => (prev + 1) % SLIDES.length)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setActiveIdx((prev) => (prev + 1) % SLIDES.length);
        }
      }}
      aria-label={`${slide.headline} ${slide.accentWord}. Click for next visual.`}
      className="cursor-glow cursor-glow-dark group relative h-[340px] w-full cursor-pointer overflow-hidden rounded-2xl border border-white/10 bg-[#08090D] shadow-2xl select-none focus:outline-none focus:ring-2 focus:ring-amber-400/50"
      style={{ perspective: 1200 }}
    >
      {/* Living 3D Crossfading Studio Visuals (Ken Burns GIF-like Motion) */}
      <AnimatePresence mode="sync">
        <motion.div
          key={slide.id}
          initial={
            prefersReduced
              ? { opacity: 0 }
              : { opacity: 0, scale: 1.04, rotateY: -6 }
          }
          animate={
            prefersReduced
              ? { opacity: 1 }
              : { opacity: 1, scale: 1, rotateY: 0 }
          }
          exit={
            prefersReduced
              ? { opacity: 0 }
              : { opacity: 0, scale: 0.98, rotateY: 6 }
          }
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0"
        >
          <motion.img
            src={slide.image}
            alt={slide.alt}
            initial={prefersReduced ? { scale: 1.03 } : slide.kenBurnsFrom}
            animate={prefersReduced ? { scale: 1.03 } : slide.kenBurnsTo}
            transition={{ duration: ROTATE_MS / 1000 + 0.6, ease: "linear" }}
            className="h-full w-full object-cover"
          />

          {/* Subtle Living Ambient Glass Sheen Sweep */}
          {!prefersReduced && (
            <motion.div
              aria-hidden="true"
              initial={{ x: "-120%", opacity: 0 }}
              animate={{ x: "180%", opacity: [0, 0.22, 0] }}
              transition={{ duration: 2.2, ease: "easeInOut" }}
              className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-amber-200/25 to-transparent"
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Deep Cinematic Bottom Vignette for Crisp Typography */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08090D] via-[#08090D]/45 to-transparent"
      />

      {/* Curated Editorial Words Overlay (Zero Timers, Zero Numbers, Zero Chrome) */}
      <div className="absolute inset-x-0 bottom-0 z-10 p-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.id}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="font-editorial text-[28px] leading-[1.12] font-normal tracking-tight text-[#F6F5F1] drop-shadow-sm">
              {slide.headline}{" "}
              <span className="italic text-amber-400">{slide.accentWord}</span>
            </p>
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-300/90">
              {slide.caption}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
