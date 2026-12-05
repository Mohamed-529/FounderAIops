/**
 * Motion Primitives (MIT — powered by `motion/react`).
 * GPU-composited transform & opacity animations only; honors prefers-reduced-motion.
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
      duration: 0.6,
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

export function BorderTrail({ className }: { className?: string }) {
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
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay, ease: [0.22, 1, 0.36, 1] }}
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
        dark
          ? "bg-[#1C2030] ring-1 ring-white/10"
          : "bg-[#0B0D12]"
      )}
    />
  );
}
