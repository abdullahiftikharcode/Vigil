"use client";

import { useEffect, useState } from "react";
import { useWake } from "@/lib/store";

const STEPS = [
  { from: 0, text: "Checking in with the plant floor…" },
  { from: 8, text: "Reading the latest sensor logs…" },
  { from: 20, text: "Almost there, syncing 100 machines…" },
];

/** Calm "getting ready" line shown while the data service wakes up. Renders nothing otherwise. */
export function WakeStatus({ className = "" }: { className?: string }) {
  const wake = useWake();
  const [now, setNow] = useState(0);
  const active = wake.phase === "waking" && wake.since !== null;

  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [active]);

  if (!active) return null;
  const secs = now ? Math.max(0, (now - (wake.since as number)) / 1000) : 0;
  const step = [...STEPS].reverse().find((s) => secs >= s.from) ?? STEPS[0];
  return (
    <div role="status" aria-live="polite" className={`wake-pill ${className}`}>
      <span className="wake-dot" aria-hidden="true" />
      <span key={step.from} className="wake-text">
        {step.text}
      </span>
    </div>
  );
}
