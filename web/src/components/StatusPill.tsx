"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn, numberWord } from "@/lib/format";
import { usePrefersReducedMotion } from "@/lib/motion";

type Counts = { red: number; yellow: number; green: number };

const STATES = [
  { key: "red", label: "at risk", icon: "/icons/risk.png", tile: "#F87171", pill: "#FEE2E2" },
  { key: "yellow", label: "to watch", icon: "/icons/watch.png", tile: "#FBBF24", pill: "#FEF3C7" },
  { key: "green", label: "running fine", icon: "/icons/ok.png", tile: "#34D399", pill: "#D1FAE5" },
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
  const gid = useId();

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
  const c = reduced ? list[0] : cur;
  const full = `${total} machines watched: ${STATES.map((s) => `${counts[s.key]} ${s.label}`).join(", ")}.`;

  return (
    <h1
      className="text-[32px] font-medium leading-[1.05] tracking-[-0.04em] min-[380px]:text-[40px] sm:text-[64px]"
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
          <span className="pillwrap" style={{ "--tile": c.tile, "--blk": c.pill } as React.CSSProperties}>
            {/* One drawn silhouette: icon tile, smooth dip, and the word block's left edge. */}
            <span className="pilltile">
              <svg className="pillshape" viewBox="0 0 162 125" aria-hidden="true">
                <defs>
                  <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="120" x2="146" y1="0" y2="0">
                    <stop offset="0" className="pillneck-a" />
                    <stop offset="1" className="pillneck-b" />
                  </linearGradient>
                </defs>
                <path
                  fill={`url(#${gid})`}
                  d="M28 0H104C118 0 122 19 132 19C142 19 146 0 160 0H162V125H160C146 125 142 106 132 106C122 106 118 125 104 125H28A28 28 0 0 1 0 97V28A28 28 0 0 1 28 0Z"
                />
              </svg>
              {list.map((s, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={s.key}
                  src={s.icon}
                  alt=""
                  draggable={false}
                  className="pilltile-icon"
                  data-on={i === shown ? "1" : "0"}
                />
              ))}
            </span>
            <span className="pillblock">
              <Slot items={list.map((s) => s.label)} active={shown} ready={ready} />
            </span>
          </span>
          <span>today.</span>
        </span>
      </span>
    </h1>
  );
}
