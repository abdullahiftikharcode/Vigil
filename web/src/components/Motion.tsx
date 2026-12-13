"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/format";
import { useCountUp, useInView } from "@/lib/motion";

type Tag = "div" | "li" | "section" | "header";

/** Fades up (opacity + small translateY) when scrolled into view. Keep it on a wrapper, not on a hover card. */
export function Reveal({
  as = "div",
  delay = 0,
  className,
  children,
}: {
  as?: Tag;
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref);
  const T = as as "div";
  return (
    <T ref={ref} className={cn("reveal", seen && "reveal-in", className)} style={{ transitionDelay: seen && delay ? `${delay}ms` : undefined }}>
      {children}
    </T>
  );
}

/** Height auto open/close using the grid-rows trick. */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className="accordion" data-open={open}>
      <div className="min-h-0 overflow-hidden" inert={!open}>
        {children}
      </div>
    </div>
  );
}

export function CountUp({ value, ready }: { value: number; ready: boolean }) {
  const v = useCountUp(value, ready);
  return <>{v}</>;
}

const CAPS = [
  "Predicts failures 24h ahead",
  "Urdu and Roman Urdu answers",
  "Voice notes",
  "Manual page citations",
  "Auto work orders",
  "Telegram alerts",
  "Repair history search",
];

export function Marquee() {
  const row = (hidden: boolean) => (
    <ul className="marquee-row" aria-hidden={hidden || undefined}>
      {CAPS.map((c) => (
        <li key={c} className="flex items-center gap-10">
          <span>{c}</span>
          <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#c9cac4]" />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="marquee" aria-label="What Vigil does">
      <div className="marquee-track">
        {row(false)}
        <div className="marquee-dup">{row(true)}</div>
      </div>
    </div>
  );
}
