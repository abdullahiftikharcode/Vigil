"use client";

import { useEffect, useState, useSyncExternalStore, type RefObject } from "react";

const RM = "(prefers-reduced-motion: reduce)";

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(RM);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(RM).matches,
    () => false,
  );
}

/** True once the element has entered the viewport (stays true). */
export function useInView(ref: RefObject<Element | null>, margin = "0px"): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fallback = setTimeout(() => setSeen(true), 600);
    if (typeof IntersectionObserver === "undefined") {
      return () => clearTimeout(fallback);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          clearTimeout(fallback);
          io.disconnect();
        }
      },
      { rootMargin: margin, threshold: 0.01 },
    );
    io.observe(el);
    return () => {
      clearTimeout(fallback);
      io.disconnect();
    };
  }, [ref, margin]);
  return seen;
}

/** Counts from 0 to target once, when `ready` first becomes true. Later changes show directly. */
export function useCountUp(target: number, ready: boolean, duration = 900): number {
  const [v, setV] = useState(0);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    if (!ready || finished) return;
    const reduce = window.matchMedia(RM).matches;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = reduce ? 1 : Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setV(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(step);
      else setFinished(true);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ready, finished, target, duration]);
  return finished ? target : v;
}
