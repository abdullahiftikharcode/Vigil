"use client";

import { useEffect, useRef } from "react";

/** The problems Vigil hears about on the floor, flowing past like a feed. */
const FAULTS = [
  { label: "Vibration spike", bg: "#A7F374" },
  { label: "Pressure drop", bg: "#A6CBFF" },
  { label: "Motor garam hai", bg: "#FFEE7A" },
  { label: "Bearing noise", bg: "#D6AEFF" },
  { label: "Voltage dip", bg: "#93EBDB" },
  { label: "Seal leak", bg: "#A7F374" },
  { label: "Rotor imbalance", bg: "#A6CBFF" },
  { label: "Belt slipping", bg: "#FFEE7A" },
];
/** Enough pills to cover the widest screen, with some waiting off-screen. */
const PILLS = [...FAULTS, ...FAULTS, ...FAULTS];
/** Space between pills along the curve; small, so the gooey filter joins them into one ribbon. */
const GAP = 6;
/** Travel speed, px per second (measured from the reference: slow and calm). */
const SPEED = 32;
/** Steepest slope of the curve (about 13 degrees of tilt). */
const MAX_SLOPE = 0.23;
/** Arc-length table resolution, px. */
const STEP = 4;

/**
 * A ribbon of pills that flows right to left along a valley-shaped curve: high at both
 * edges, dipping behind whatever sits in the middle. Each pill tilts with the curve.
 */
export function Ribbon() {
  const box = useRef<HTMLDivElement>(null);
  const shapes = useRef<(HTMLSpanElement | null)[]>([]);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0;
    let H = 0;
    let A = 0;
    let M = 0;
    let L = 0;
    let total = 0;
    let pillH = 0;
    let widths: number[] = [];
    let offs: number[] = [];
    let xs = new Float32Array(0);
    let arc = new Float32Array(0);

    // Height of the curve at x: a cosine valley across the screen, flat beyond the edges.
    const uOf = (x: number) => Math.max(-1, Math.min(1, (x - W / 2) / (W / 2)));
    const yOf = (x: number) => H / 2 + A * Math.cos(Math.PI * uOf(x));
    const slopeOf = (x: number) => {
      const u = (x - W / 2) / (W / 2);
      return Math.abs(u) >= 1 ? 0 : (-A * Math.PI * Math.sin(Math.PI * u)) / (W / 2);
    };
    // Arc length to x, so pills keep the same gap on the slopes as on the flat.
    const xAt = (s: number) => {
      let lo = 0;
      let hi = arc.length - 1;
      if (s <= 0) return xs[0] + s;
      if (s >= arc[hi]) return xs[hi] + (s - arc[hi]);
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (arc[mid] < s) lo = mid;
        else hi = mid;
      }
      const f = (s - arc[lo]) / (arc[hi] - arc[lo] || 1);
      return xs[lo] + f * (xs[hi] - xs[lo]);
    };

    const layout = () => {
      W = el.clientWidth;
      H = el.clientHeight;
      widths = shapes.current.map((s) => s?.offsetWidth ?? 0);
      pillH = shapes.current[0]?.offsetHeight ?? 0;
      const maxW = Math.max(0, ...widths);
      // Steep enough to read as a curve, never so deep that a tilted pill leaves the strip.
      A = Math.max(0, Math.min((MAX_SLOPE * (W / 2)) / Math.PI, H / 2 - pillH / 2 - maxW * 0.12));
      M = maxW + 40;
      const n = Math.ceil((W + 2 * M) / STEP) + 1;
      xs = new Float32Array(n);
      arc = new Float32Array(n);
      let prevY = 0;
      for (let i = 0; i < n; i++) {
        const x = -M + i * STEP;
        const y = yOf(x);
        xs[i] = x;
        arc[i] = i === 0 ? 0 : arc[i - 1] + Math.hypot(STEP, y - prevY);
        prevY = y;
      }
      L = arc[n - 1];
      offs = [];
      total = 0;
      for (const w of widths) {
        offs.push(total);
        total += w + GAP;
      }
    };

    const place = (shift: number) => {
      if (!total) return;
      for (let i = 0; i < widths.length; i++) {
        const w = widths[i];
        const p = (((offs[i] - shift) % total) + total) % total;
        let t: string;
        if (p > L) {
          t = `translate3d(${-w - M}px, 0, 0)`; // waiting off-screen
        } else {
          const x = xAt(p + w / 2);
          const ang = Math.atan(slopeOf(x));
          t = `translate3d(${(x - w / 2).toFixed(2)}px, ${(yOf(x) - pillH / 2).toFixed(2)}px, 0) rotate(${ang.toFixed(4)}rad)`;
        }
        const s = shapes.current[i];
        const l = labels.current[i];
        if (s) s.style.transform = t;
        if (l) l.style.transform = t;
      }
    };

    let elapsed = 0;
    let last = 0;
    let raf = 0;
    let visible = false;
    const tick = (now: number) => {
      elapsed += Math.min(50, last ? now - last : 0);
      last = now;
      place((elapsed / 1000) * SPEED);
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (calm || raf) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const relayout = () => {
      layout();
      place((elapsed / 1000) * SPEED);
      el.dataset.ready = "1";
    };
    relayout();
    void document.fonts?.ready.then(relayout);
    const ro = new ResizeObserver(relayout);
    ro.observe(el);
    // Only animate while the ribbon is on screen.
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(el);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <div ref={box} className="ribbon-bleed" aria-hidden="true">
      {/* Gooey merge: blur the shapes together, then sharpen the alpha back up. */}
      <svg width="0" height="0" className="absolute" focusable="false">
        <filter id="vigil-goo" x="-5%" y="-20%" width="110%" height="140%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
          <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </svg>
      <div className="ribbon-layer ribbon-shapes">
        {PILLS.map((f, i) => (
          <span
            key={i}
            ref={(n) => {
              shapes.current[i] = n;
            }}
            className="ribbon-pill"
            style={{ background: f.bg }}
          >
            {f.label}
          </span>
        ))}
      </div>
      <div className="ribbon-layer ribbon-labels">
        {PILLS.map((f, i) => (
          <span
            key={i}
            ref={(n) => {
              labels.current[i] = n;
            }}
            className="ribbon-pill"
          >
            {f.label}
          </span>
        ))}
      </div>
    </div>
  );
}
