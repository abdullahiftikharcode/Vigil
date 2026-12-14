"use client";

import { useEffect, useRef } from "react";

/** Grid cell size: must match `.grid-bg` background-size in globals.css. */
const CELL = 24;
/** How long a lit cell takes to fade out, in ms. */
const LIFE = 2600;
/** Share of LIFE a cell stays fully lit before it starts to fade. */
const HOLD = 0.45;
/** Ink, at a whisper: the trail reads as the grid filling in, tile by tile. */
const INK = "31, 32, 28";
const FILL = 0.1;
/** Light gap between lit tiles, in px, so a trail reads as tiles even where the page grid has faded out. */
const GAP = 2;
/** Longest stretch walked in one event, in cells (a big jump or fast scroll). */
const MAX_STEPS = 80;

type Cell = { t: number; s: number };

/**
 * The page grid, plus a trail of cells that fill in under the mouse and fade out.
 * The trail has its own full-screen layer, so it reaches the left and right edges
 * and every page, all the way down. Mouse only; reduced motion turns it off.
 */
export function GridBackground() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    // Cells are keyed in page space, so they stay pinned to the grid while the page scrolls.
    const cells = new Map<string, Cell>();
    let raf = 0;
    let dpr = 1;
    let client: { x: number; y: number } | null = null;
    let page: { x: number; y: number } | null = null;

    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(window.innerWidth * dpr);
      cv.height = Math.round(window.innerHeight * dpr);
    };
    size();

    const light = (cx: number, cy: number, t: number, s: number) => {
      if (cx < 0 || cy < 0) return;
      const k = `${cx},${cy}`;
      const prev = cells.get(k);
      cells.set(k, { t, s: Math.max(s, prev && t - prev.t < LIFE * HOLD ? prev.s : 0) });
    };

    const draw = (now: number) => {
      const sx = window.scrollX;
      const sy = window.scrollY;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (const [k, c] of cells) {
        const age = (now - c.t) / LIFE;
        if (age >= 1) {
          cells.delete(k);
          continue;
        }
        const fade = age < HOLD ? 1 : 1 - (age - HOLD) / (1 - HOLD);
        const [cx, cy] = k.split(",").map(Number);
        const x = cx * CELL - sx;
        const y = cy * CELL - sy;
        if (x < -CELL || y < -CELL || x > window.innerWidth || y > window.innerHeight) continue;
        ctx.fillStyle = `rgba(${INK}, ${(FILL * c.s * fade).toFixed(4)})`;
        // A tile inside the cell, with a light gap where the 1px grid line runs (top and left edge).
        ctx.fillRect(x + GAP - 1, y + GAP - 1, CELL - GAP, CELL - GAP);
      }
      raf = cells.size ? requestAnimationFrame(draw) : 0;
    };

    const walk = (x: number, y: number) => {
      const now = performance.now();
      const from = page ?? { x, y };
      // Half-cell steps, so a fast flick still leaves an unbroken trail.
      const steps = Math.min(MAX_STEPS, Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / (CELL / 2))));
      for (let i = 1; i <= steps; i++) {
        const cx = Math.floor((from.x + ((x - from.x) * i) / steps) / CELL);
        const cy = Math.floor((from.y + ((y - from.y) * i) / steps) / CELL);
        light(cx, cy, now, 1);
        // Softer neighbours above and below thicken the trail into a 1 to 3 tile band, like a brush.
        if (Math.random() < 0.4) light(cx, cy + (Math.random() < 0.5 ? -1 : 1), now, 0.65 + Math.random() * 0.35);
        if (Math.random() < 0.12) light(cx + (Math.random() < 0.5 ? -1 : 1), cy, now, 0.6);
      }
      page = { x, y };
      if (!raf) raf = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      client = { x: e.clientX, y: e.clientY };
      walk(e.clientX + window.scrollX, e.clientY + window.scrollY);
    };
    // Scrolling under a resting mouse moves it across the grid too.
    const onScroll = () => {
      if (client) walk(client.x + window.scrollX, client.y + window.scrollY);
      else if (cells.size && !raf) raf = requestAnimationFrame(draw);
    };
    const onOut = (e: PointerEvent) => {
      if (!e.relatedTarget) {
        client = null;
        page = null;
      }
    };
    const onResize = () => {
      size();
      if (!raf) raf = requestAnimationFrame(draw);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("pointerout", onOut);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("pointerout", onOut);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div className="grid-bg" aria-hidden="true" />
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none fixed inset-0 block h-screen w-screen" style={{ zIndex: -2 }} />
    </>
  );
}
