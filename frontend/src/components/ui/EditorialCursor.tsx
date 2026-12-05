/**
 * React-Bits-Inspired Global Editorial Cursor Halo & Tactile Surface Spotlight.
 * - 100% GPU-composited (`translate3d` / `scale` / `opacity`) via `motion/react` spring motion values.
 * - Zero React re-renders on pointermove.
 * - Expands into an amber/emerald precision reticle on buttons, links, and interactive cards.
 * - Updates `--cx`/`--cy` CSS variables on `.cursor-glow` surfaces for tactile ambient spotlight feel.
 * - Automatically disabled on touch devices (`pointer: coarse`) and when `prefers-reduced-motion` is enabled.
 */
import { useEffect, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";

type CursorMode = "default" | "action" | "card" | "text";

export function EditorialCursor() {
  const prefersReduced = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<CursorMode>("default");
  const [pressed, setPressed] = useState(false);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  // Outer trailing halo ring (silky spring inertia)
  const haloX = useSpring(mouseX, { stiffness: 360, damping: 28, mass: 0.45 });
  const haloY = useSpring(mouseY, { stiffness: 360, damping: 28, mass: 0.45 });

  // Inner precision dot (instant crisp tracking)
  const dotX = useSpring(mouseX, { stiffness: 950, damping: 45, mass: 0.2 });
  const dotY = useSpring(mouseY, { stiffness: 950, damping: 45, mass: 0.2 });

  useEffect(() => {
    if (prefersReduced || typeof window === "undefined") {
      setEnabled(false);
      return;
    }
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    if (!finePointer) {
      setEnabled(false);
      return;
    }
    setEnabled(true);

    let lastGlowEl: HTMLElement | null = null;

    const handleMove = (e: PointerEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setVisible(true);

      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Update ambient radial spotlight coordinates on hovered `.cursor-glow` card/button
      const glowTarget = target.closest(".cursor-glow") as HTMLElement | null;
      if (lastGlowEl && lastGlowEl !== glowTarget) {
        lastGlowEl.removeAttribute("data-glow-active");
      }
      if (glowTarget) {
        const rect = glowTarget.getBoundingClientRect();
        glowTarget.style.setProperty("--cx", `${e.clientX - rect.left}px`);
        glowTarget.style.setProperty("--cy", `${e.clientY - rect.top}px`);
        glowTarget.setAttribute("data-glow-active", "true");
        lastGlowEl = glowTarget;
      } else {
        lastGlowEl = null;
      }

      // Detect interactive target kind for tactile reticle feedback
      if (target.closest("input, textarea, select")) {
        setMode("text");
      } else if (target.closest("button, a, [role='button']")) {
        setMode("action");
      } else if (target.closest(".cursor-glow, [data-cursor='card']")) {
        setMode("card");
      } else {
        setMode("default");
      }
    };

    const handleDown = () => setPressed(true);
    const handleUp = () => setPressed(false);
    const handleLeave = () => {
      setVisible(false);
      if (lastGlowEl) {
        lastGlowEl.removeAttribute("data-glow-active");
        lastGlowEl = null;
      }
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("pointerdown", handleDown, { passive: true });
    window.addEventListener("pointerup", handleUp, { passive: true });
    document.addEventListener("mouseleave", handleLeave);

    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerdown", handleDown);
      window.removeEventListener("pointerup", handleUp);
      document.removeEventListener("mouseleave", handleLeave);
    };
  }, [prefersReduced, mouseX, mouseY]);

  if (!enabled || prefersReduced) return null;

  const haloScale = pressed
    ? 0.82
    : mode === "action"
      ? 1.65
      : mode === "card"
        ? 1.35
        : mode === "text"
          ? 0.6
          : 1;

  const haloBorder =
    mode === "action"
      ? "border-amber-400 bg-amber-400/12 shadow-[0_0_24px_rgba(245,158,11,0.35)]"
      : mode === "card"
        ? "border-emerald-400/80 bg-emerald-400/10 shadow-[0_0_20px_rgba(16,185,129,0.22)]"
        : "border-[#0B0D12]/35 bg-amber-400/[0.04] ring-1 ring-white/30";

  return (
    <>
      {/* Outer Magnetic Trailing Reticle Ring */}
      <motion.div
        aria-hidden="true"
        style={{
          x: haloX,
          y: haloY,
          translateX: "-50%",
          translateY: "-50%",
        }}
        animate={{
          opacity: visible ? 1 : 0,
          scale: haloScale,
        }}
        transition={{
          scale: { type: "spring", stiffness: 420, damping: 26 },
          opacity: { duration: 0.16 },
        }}
        className={`pointer-events-none fixed top-0 left-0 z-[9998] h-8 w-8 rounded-full border-[1.5px] transition-colors duration-150 ${haloBorder}`}
      />

      {/* Precision Micro Center Dot */}
      <motion.div
        aria-hidden="true"
        style={{
          x: dotX,
          y: dotY,
          translateX: "-50%",
          translateY: "-50%",
        }}
        animate={{
          opacity: visible && mode !== "text" ? 1 : 0,
          scale: pressed ? 1.45 : mode === "action" ? 0.65 : 1,
        }}
        transition={{ duration: 0.12 }}
        className={`pointer-events-none fixed top-0 left-0 z-[9999] h-1.5 w-1.5 rounded-full transition-colors duration-150 ${
          mode === "action"
            ? "bg-amber-400"
            : mode === "card"
              ? "bg-emerald-400"
              : "bg-amber-500 ring-1 ring-[#0B0D12]/40"
        }`}
      />
    </>
  );
}
