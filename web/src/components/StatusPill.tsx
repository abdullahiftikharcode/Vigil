"use client";

import { useEffect, useRef, useState } from "react";
import { cn, numberWord } from "@/lib/format";
import { usePrefersReducedMotion } from "@/lib/motion";

type Counts = { red: number; yellow: number; green: number };

const STATES = [
  { key: "red", label: "at risk", glyph: "■", tile: "#F87171", pill: "#FEE2E2" },
  { key: "yellow", label: "to watch", glyph: "▲", tile: "#FBBF24", pill: "#FEF3C7" },
  { key: "green", label: "running fine", glyph: "●", tile: "#34D399", pill: "#D1FAE5" },
] as const;

const word = (n: number) => (n === 0 ? "No" : numberWord(n));

/** Masked slot: width morphs to the active item, others wait above or below. */
function Slot({ items, active, ready }: { items: string[]; active: number; ready: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const refs = useRef<Array<HTMLSpanElement | null>>([]);
  const n = items.length;

  useEffect(() => {
    const fit = () => {
      const el = refs.current[active];
      if (el && box.current) box.current.style.width = `${el.offsetWidth}px`;
    };
    fit();
    void document.fonts?.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [active, items]);

  const widest = items.reduce((a, b) => (b.length > a.length ? b : a), "");
  return (
    <span ref={box} className={cn("slot", ready && "slot-ready")} style={{ width: `${widest.length * 0.5}em` }}>
      {items.map((t, i) => {
        const pos = (i - active + n) % n;
        const state = pos === 0 ? "now" : pos === n - 1 ? "past" : "next";
        return (
          <span
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className="slot-item"
            data-state={state}
          >
            {t}
          </span>
        );
      })}
    </span>
  );
}

export function StatusPill({ counts, total }: { counts: Counts; total: number }) {
  const reduced = usePrefersReducedMotion();
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);

  let list = STATES.filter((s) => counts[s.key] > 0);
  if (list.length === 0) list = [STATES[0]];
  const n = list.length;
  const active = tick % n;
  const cur = list[active];

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 120);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (reduced || paused || n < 2) return;
    const id = setInterval(() => setTick((t) => t + 1), 2400);
    return () => clearInterval(id);
  }, [reduced, paused, n]);

  const shown = reduced ? 0 : active;
  const full = `${total} machines watched: ${STATES.map((s) => `${counts[s.key]} ${s.label}`).join(", ")}.`;

  return (
    <h1
      className="text-[40px] font-medium leading-[1.05] tracking-[-0.04em] sm:text-[64px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className="sr-only">{full}</span>
      <span aria-hidden="true" aria-live="off">
        {total || "Your"} machines watched.
        <br />
        <span className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <Slot items={list.map((s) => word(counts[s.key]))} active={shown} ready={ready} />
          <span className="pillwrap" style={{ background: (reduced ? list[0] : cur).pill }}>
            <span className="pilltile" style={{ background: (reduced ? list[0] : cur).tile }}>
              {list.map((s, i) => (
                <span key={s.key} className="pilltile-glyph" style={{ opacity: i === shown ? 1 : 0 }}>
                  {s.glyph}
                </span>
              ))}
            </span>
            <Slot items={list.map((s) => s.label)} active={shown} ready={ready} />
          </span>
          <span>today.</span>
        </span>
      </span>
    </h1>
  );
}
