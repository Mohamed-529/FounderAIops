/**
 * Motion Primitives (MIT — powered by `motion/react`).
 * GPU-composited transform & opacity animations only; strictly honors prefers-reduced-motion.
 */
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { cn } from "../../lib/cn";

export function TextEffect({
  children,
  className,
  delay = 0,
}: {
  children: string;
  className?: string;
  delay?: number;
}) {
  const prefersReduced = useReducedMotion();
  const words = children.split(" ");
  if (prefersReduced) {
    return <span className={className}>{children}</span>;
  }
  return (
    <span className={cn("inline-flex flex-wrap gap-x-[0.24em]", className)}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.32,
            delay: delay + idx * 0.03,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="inline-block"
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
}

/**
 * Editorial Masked Line-by-Line Typography Reveal.
 * Each line slides smoothly upward out of an overflow-hidden mask (transform/opacity only).
 */
export function MaskedLineReveal({
  lines,
  className,
  delay = 0,
}: {
  lines: ReactNode[];
  className?: string;
  delay?: number;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <span className={cn("block", className)}>
      {lines.map((line, idx) => (
        <span key={idx} className="block overflow-hidden pb-[0.06em]">
          <motion.span
            className="block"
            initial={prefersReduced ? { opacity: 0 } : { y: "108%", opacity: 0 }}
            animate={prefersReduced ? { opacity: 1 } : { y: "0%", opacity: 1 }}
            transition={{
              duration: prefersReduced ? 0.2 : 0.62,
              delay: delay + idx * 0.09,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

export function AnimatedNumber({
  value,
  suffix = "",
  className,
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(prefersReduced ? value : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    const controls = animate(0, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value, prefersReduced]);

  return (
    <span className={cn("tabular-nums", className)}>
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

export function BorderTrail({ className }: { className?: string }) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      <motion.div
        aria-hidden="true"
        className={cn(
          "absolute top-0 left-0 h-[2px] w-28 bg-gradient-to-r from-transparent via-amber-500 to-transparent",
          className
        )}
        initial={{ x: "-100%" }}
        animate={{ x: "520%" }}
        transition={{
          duration: 2.6,
          repeat: Infinity,
          ease: "linear",
        }}
      />
    </div>
  );
}

export function FadeInSection({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={prefersReduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: 0.34, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Viewport-triggered staggered editorial container + child item.
 */
export function StaggeredGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: prefersReduced ? 0 : 0.065,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggeredItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      variants={{
        hidden: prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedTabIndicator({
  layoutId,
  dark = false,
}: {
  layoutId: string;
  dark?: boolean;
}) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={{ type: "spring", stiffness: 460, damping: 36 }}
      className={cn(
        "absolute inset-0 -z-10 rounded-lg",
        dark ? "bg-[#1C2030] ring-1 ring-white/10" : "bg-[#0B0D12]"
      )}
    />
  );
}

/**
 * Cursor-Tracking Ambient Spotlight + Subtle 3D Perspective Tilt Card.
 * Uses motion values directly (zero React re-renders per mousemove, 60 FPS GPU-composited).
 */
export function SpotlightTiltCard({
  children,
  className,
  spotlightColor = "rgba(245, 158, 11, 0.14)",
  onClick,
  selected = false,
}: {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
  onClick?: () => void;
  selected?: boolean;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLButtonElement | null>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const normX = useMotionValue(0);
  const normY = useMotionValue(0);

  const smoothRotateX = useSpring(useTransform(normY, [-0.5, 0.5], [4.5, -4.5]), {
    stiffness: 260,
    damping: 26,
    mass: 0.5,
  });
  const smoothRotateY = useSpring(useTransform(normX, [-0.5, 0.5], [-4.5, 4.5]), {
    stiffness: 260,
    damping: 26,
    mass: 0.5,
  });

  const spotlightBg = useMotionTemplate`radial-gradient(280px circle at ${mouseX}px ${mouseY}px, ${spotlightColor}, transparent 75%)`;

  const handleMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (prefersReduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    mouseX.set(x);
    mouseY.set(y);
    normX.set(x / rect.width - 0.5);
    normY.set(y / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    normX.set(0);
    normY.set(0);
  };

  return (
    <div style={{ perspective: 900 }} className="h-full">
      <motion.button
        ref={ref}
        type="button"
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={
          prefersReduced
            ? undefined
            : {
                rotateX: smoothRotateX,
                rotateY: smoothRotateY,
                transformStyle: "preserve-3d",
              }
        }
        whileTap={prefersReduced ? undefined : { scale: 0.99 }}
        className={cn(
          "group relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-colors",
          selected
            ? "border-[#0B0D12] bg-white ring-2 ring-[#0B0D12]/15 shadow-sm"
            : "border-[#E2E0D8] bg-white hover:border-[#0B0D12]/45",
          className
        )}
      >
        {/* Cursor-Tracking Radial Spotlight Layer */}
        {!prefersReduced && (
          <motion.span
            aria-hidden="true"
            style={{ background: spotlightBg }}
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        )}
        <div className="relative z-10 flex h-full flex-col justify-between">{children}</div>
      </motion.button>
    </div>
  );
}

/**
 * Magnetic Hover Pull CTA Button.
 * Gently pulls toward the cursor on hover (transform-only, disabled when reduced motion or disabled).
 */
export function MagneticButton({
  children,
  className,
  onClick,
  disabled = false,
  type = "button",
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLButtonElement | null>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 22, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 320, damping: 22, mass: 0.4 });

  const handleMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (prefersReduced || disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    rawX.set(dx * 5);
    rawY.set(dy * 4);
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={prefersReduced ? undefined : { x, y }}
      whileTap={prefersReduced || disabled ? undefined : { scale: 0.97 }}
      className={className}
    >
      {children}
    </motion.button>
  );
}
