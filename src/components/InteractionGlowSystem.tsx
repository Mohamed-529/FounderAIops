import React, { useEffect } from 'react';

const PROXIMITY_RADIUS = 72;
const TARGET_SELECTOR =
  'button[class*="rounded"]:not(:disabled):not([aria-disabled="true"]), .react-flow__controls-button:not(:disabled)';

export const InteractionGlowSystem: React.FC = () => {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const finePointerMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    let enabled = finePointerMq.matches && !reducedMotionMq.matches;
    let rafId: number | null = null;
    let pointerActive = false;
    let targetX = -200;
    let targetY = -200;
    let lastCheckedX = -9999;
    let lastCheckedY = -9999;
    const activeNodes = new Set<HTMLElement>();

    const clearAllNodes = () => {
      for (const el of activeNodes) {
        el.style.removeProperty('--fo-glow');
        el.style.removeProperty('--fo-mx');
        el.style.removeProperty('--fo-my');
      }
      activeNodes.clear();
    };

    const updateProximityFields = (px: number, py: number) => {
      const nextActive = new Set<HTMLElement>();
      const candidates = document.querySelectorAll<HTMLElement>(TARGET_SELECTOR);

      for (let i = 0; i < candidates.length; i += 1) {
        const el = candidates[i];
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        if (
          px < rect.left - PROXIMITY_RADIUS ||
          px > rect.right + PROXIMITY_RADIUS ||
          py < rect.top - PROXIMITY_RADIUS ||
          py > rect.bottom + PROXIMITY_RADIUS
        ) {
          continue;
        }

        const dx = px < rect.left ? rect.left - px : px > rect.right ? px - rect.right : 0;
        const dy = py < rect.top ? rect.top - py : py > rect.bottom ? py - rect.bottom : 0;
        const dist = Math.hypot(dx, dy);

        if (dist <= PROXIMITY_RADIUS) {
          const linear = 1 - dist / PROXIMITY_RADIUS;
          const eased = linear * linear * (3 - 2 * linear);

          const localX = Math.max(-16, Math.min(rect.width + 16, px - rect.left));
          const localY = Math.max(-16, Math.min(rect.height + 16, py - rect.top));

          el.style.setProperty('--fo-mx', `${localX.toFixed(1)}px`);
          el.style.setProperty('--fo-my', `${localY.toFixed(1)}px`);
          el.style.setProperty('--fo-glow', eased.toFixed(3));
          nextActive.add(el);
        }
      }

      for (const prev of activeNodes) {
        if (!nextActive.has(prev)) {
          prev.style.setProperty('--fo-glow', '0');
        }
      }
      activeNodes.clear();
      for (const el of nextActive) {
        activeNodes.add(el);
      }
    };

    const tick = () => {
      rafId = null;
      if (!enabled || !pointerActive) return;

      if (Math.abs(targetX - lastCheckedX) > 0.5 || Math.abs(targetY - lastCheckedY) > 0.5) {
        lastCheckedX = targetX;
        lastCheckedY = targetY;
        updateProximityFields(targetX, targetY);
      }
    };

    const scheduleTick = () => {
      if (rafId === null && enabled && pointerActive) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!enabled || e.pointerType === 'touch') return;
      pointerActive = true;
      targetX = e.clientX;
      targetY = e.clientY;
      scheduleTick();
    };

    const onLeaveOrBlur = () => {
      pointerActive = false;
      clearAllNodes();
    };

    const onScroll = () => {
      if (!enabled || !pointerActive) return;
      lastCheckedX = -9999;
      scheduleTick();
    };

    const syncEnvironment = () => {
      enabled = finePointerMq.matches && !reducedMotionMq.matches;
      if (!enabled) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        pointerActive = false;
        clearAllNodes();
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('mouseleave', onLeaveOrBlur);
    window.addEventListener('blur', onLeaveOrBlur);
    finePointerMq.addEventListener('change', syncEnvironment);
    reducedMotionMq.addEventListener('change', syncEnvironment);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      clearAllNodes();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('mouseleave', onLeaveOrBlur);
      window.removeEventListener('blur', onLeaveOrBlur);
      finePointerMq.removeEventListener('change', syncEnvironment);
      reducedMotionMq.removeEventListener('change', syncEnvironment);
    };
  }, []);

  return null;
};
