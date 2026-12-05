/**
 * Bespoke FounderOps AI Brand Monogram (Signal-Prism + Decision Node).
 * Custom geometric SVG mark: Obsidian chamber + emerald verification beam + amber founder node.
 */
import { motion, useReducedMotion } from "motion/react";

interface Props {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: "h-7 w-7",
  md: "h-9 w-9",
  lg: "h-11 w-11",
};

export function BrandLogo({ size = "md", className = "" }: Props) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.span
      whileHover={prefersReduced ? undefined : { scale: 1.06, rotate: -2 }}
      whileTap={prefersReduced ? undefined : { scale: 0.96 }}
      transition={{ type: "spring", stiffness: 420, damping: 24 }}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-[#12151E] shadow-[0_0_16px_rgba(245,158,11,0.12)] ${SIZE_MAP[size]} ${className}`}
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-[78%] w-[78%]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="fo-prism-beam" x1="6" y1="26" x2="29" y2="9" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="55%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
          <linearGradient id="fo-monolith" x1="8" y1="6" x2="22" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F6F5F1" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
        </defs>

        {/* Outer Architectural Octagon Frame */}
        <path
          d="M11 4H25L32 11V25L25 32H11L4 25V11L11 4Z"
          stroke="rgba(246,245,241,0.18)"
          strokeWidth="1.25"
        />

        {/* Sculpted Geometric "F" Signal Pillar */}
        <path
          d="M11.5 26.5V10.5H23.5"
          stroke="url(#fo-monolith)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Emerald-to-Amber Refracted Verification Signal Beam */}
        <path
          d="M11.5 18.5H20.5L26.5 12.5"
          stroke="url(#fo-prism-beam)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Glowing Amber Founder Decision Gate Node */}
        <circle cx="26.5" cy="12.5" r="3.1" fill="#F59E0B" />
        <circle cx="26.5" cy="12.5" r="5.2" stroke="rgba(245,158,11,0.35)" strokeWidth="1.1" />

        {/* Subtle Emerald Grounded Anchor Dot */}
        <circle cx="11.5" cy="26.5" r="1.9" fill="#10B981" />
      </svg>
    </motion.span>
  );
}
