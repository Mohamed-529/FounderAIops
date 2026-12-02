/**
 * Motion Primitives (MIT — powered by `motion/react`).
 * Purposeful, restrained animation primitives: TextEffect, AnimatedNumber, BorderTrail, FadeIn, AnimatedTabPill.
 */
import { useEffect, useState, type ReactNode } from "react";
import { animate, motion } from "motion/react";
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
  const words = children.split(" ");
  return (
    <span className={cn("inline-flex flex-wrap gap-x-[0.28em]", className)}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{
            duration: 0.34,
            delay: delay + idx * 0.035,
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

export function AnimatedNumber({
  value,
  suffix = "",
  className,
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const controls = animate(0, value, {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value]);

  return (
    <span className={cn("tabular-nums", className)}>
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

export function BorderTrail({
  className,
  size = 80,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      <motion.div
        aria-hidden="true"
        className={cn(
          "absolute -top-px left-0 h-[2px] bg-gradient-to-r from-transparent via-indigo-500 to-transparent",
          className
        )}
        style={{ width: size }}
        animate={{ left: ["-20%", "110%"] }}
        transition={{
          duration: 3.6,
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
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedTabIndicator({ layoutId }: { layoutId: string }) {
  return (
    <motion.span
      layoutId={layoutId}
      transition={{ type: "spring", stiffness: 460, damping: 34 }}
      className="absolute inset-0 -z-10 rounded-lg bg-white shadow-xs ring-1 ring-slate-200/80"
    />
  );
}
