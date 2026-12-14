"use client";

import { useMemo, useRef, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { STATUS_INFO, cn, fmtDate, machineLabel, pct } from "@/lib/format";
import { useInView } from "@/lib/motion";
import { useVigil } from "@/lib/store";
import type { Machine, Status } from "@/lib/types";
import { MachineDrawer } from "./Drawer";
import { ScorePanel } from "./ScorePanel";
import { CountUp, Marquee, Reveal } from "./Motion";
import { StatusPill } from "./StatusPill";
import { Empty } from "./ui";
import { WakeStatus } from "./WakeStatus";

function Hero({ total, counts }: { total: number; counts: { red: number; yellow: number; green: number } }) {
  return (
    <header className="flex flex-col items-center gap-4 pb-2 pt-8 text-center sm:pt-12">
      <Reveal>
        <span className="rounded-[10px] border border-line bg-white px-3 py-1.5 text-[13px] font-medium">Factory floor · live view</span>
      </Reveal>
      <Reveal delay={70}>
        {total > 0 ? (
          <StatusPill counts={counts} total={total} />
        ) : (
          <div className="flex flex-col items-center gap-4">
            <h1 className="text-[40px] font-medium leading-[1.05] tracking-[-0.04em] sm:text-[64px]">
              Getting the
              <br />
              floor ready.
            </h1>
            <WakeStatus />
          </div>
        )}
      </Reveal>
      <Reveal delay={140}>
        <p className="max-w-[640px] text-base text-muted sm:text-lg">
          Vigil predicts failures 24 hours ahead, answers in Urdu or English, and writes the work order for you.
        </p>
      </Reveal>
    </header>
  );
}

function Stat({
  label,
  value,
  note,
  tone,
  text,
  ready,
  delay,
  pending,
}: {
  label: string;
  value: string | number;
  note: string;
  tone?: string;
  text?: boolean;
  ready: boolean;
  delay: number;
  pending?: boolean;
}) {
  return (
    <Reveal delay={delay} className="h-full">
      <div className="card card-hover h-full !px-5 !py-4">
        <div className="min-h-10 text-sm text-muted sm:min-h-0">{label}</div>
        <div
          className={cn(
            "flex items-center font-medium tracking-[-0.04em]",
            text ? "h-[56px] text-lg text-muted sm:h-[60px]" : "h-[56px] text-[36px] leading-tight sm:h-[60px] sm:text-[40px]",
            tone,
          )}
        >
          {pending ? (
            <span className="skeleton h-8 w-16 rounded-lg" aria-label="Loading" />
          ) : typeof value === "number" ? (
            <CountUp value={value} ready={ready} />
          ) : (
            value
          )}
        </div>
        <div className="text-xs text-muted">{pending ? "\u00a0" : note}</div>
      </div>
    </Reveal>
  );
}

function Tile({ m, onOpen }: { m: Machine; onOpen: () => void }) {
  const s = STATUS_INFO[m.status];
  // A status change plays one small scale tick; colors cross-fade through transitions.
  const [prev, setPrev] = useState(m.status);
  const [ticks, setTicks] = useState(0);
  if (prev !== m.status) {
    setPrev(m.status);
    setTicks((t) => t + 1);
  }
  const skin =
    m.status === "red"
      ? "border-red-300 bg-red-50"
      : m.status === "yellow"
        ? "border-amber-300 bg-amber-50"
        : "border-line bg-white";
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Machine ${m.machine_id}, ${s.label}, ${pct(m.failure_prob)} failure chance. Open details`}
      className={cn(
        "flex w-full flex-col gap-0.5 rounded-xl border px-2.5 py-2 text-left transition-[transform,background-color,border-color,box-shadow] duration-[250ms] ease-[var(--ease-std)] hover:-translate-y-px hover:border-[#c9cac4] hover:shadow-[0_6px_14px_-8px_rgba(31,32,28,0.25)] active:scale-[0.97]",
        skin,
        ticks > 0 && (ticks % 2 ? "tick-a" : "tick-b"),
      )}
    >
      <span className="font-mono text-xs">{machineLabel(m.machine_id)}</span>
      <span className={cn("text-xs font-semibold transition-colors duration-[400ms]", s.cls)}>
        <span aria-hidden="true">{s.mark}</span> {s.label}
      </span>
    </button>
  );
}

type Filter = "all" | Status;

export function Dashboard() {
  const { machines, asOf, source, workOrders, metrics, loading, error, refresh } = useVigil();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const gridSeen = useInView(gridRef);
  const ready = machines.length > 0;
  const pending = loading && machines.length === 0;

  const counts = useMemo(() => {
    const c = { green: 0, yellow: 0, red: 0 };
    machines.forEach((m) => c[m.status]++);
    return c;
  }, [machines]);

  const shown = useMemo(() => {
    const q = query.trim().replace(/^m-?/i, "");
    return machines
      .filter((m) => filter === "all" || m.status === filter)
      .filter((m) => !q || String(m.machine_id).includes(q))
      .sort((a, b) => a.machine_id - b.machine_id);
  }, [machines, filter, query]);

  const openWo = workOrders.filter((w) => w.status === "open").length;
  const f1 = metrics && "f1" in metrics ? metrics.f1.toFixed(2) : null;

  async function doRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  const chips: Array<{ id: Filter; label: string; n: number }> = [
    { id: "all", label: "All", n: machines.length },
    { id: "red", label: "Risk", n: counts.red },
    { id: "yellow", label: "Watch", n: counts.yellow },
    { id: "green", label: "OK", n: counts.green },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="-mb-2 flex flex-col gap-8">
        <Hero total={machines.length} counts={counts} />
        <Reveal delay={200}>
          <Marquee />
        </Reveal>
      </div>

      <section aria-label="Summary" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat pending={pending} ready={ready} delay={0} label="Machines at risk" value={counts.red + counts.yellow} note={`${counts.red} risk, ${counts.yellow} watch`} />
        <Stat pending={pending} ready={ready} delay={70} label="Predicted failures, next 24h" value={counts.red} note="Machines in the risk band" tone={counts.red ? "text-risk-ink" : undefined} />
        <Stat pending={pending} ready={ready} delay={140} label="Open work orders" value={openWo} note={`${workOrders.length} in total`} />
        <Stat pending={pending} ready={ready} delay={210} label="Model F1" value={f1 ?? "Not trained yet"} text={!f1} note={f1 ? "From the held-out test months" : "Appears when the model is merged"} />
      </section>

      <Reveal>
      <section aria-labelledby="grid-title" className="card card-hover !rounded-[20px]">
        <div className="mb-4 flex items-start justify-between gap-3 sm:items-center">
          <div className="min-w-0">
            <h2 id="grid-title" className="text-xl font-semibold tracking-[-0.02em]">
              Machine health
            </h2>
            <p className="text-xs text-muted">
              {asOf ? (
                <>
                  As of <span className="font-mono">{fmtDate(asOf)}</span>
                  {source ? ` · ${source} data` : ""} · refreshes every 30 seconds
                </>
              ) : (
                "Loading machines…"
              )}
            </p>
          </div>
          <button type="button" className="btn btn-sm shrink-0 max-sm:!w-9 max-sm:!px-0" onClick={doRefresh} aria-label="Refresh machines now">
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
            {chips.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={filter === c.id}
                onClick={() => setFilter(c.id)}
                className={cn(
                  "chip h-9 cursor-pointer px-3.5 text-[13px] active:scale-[0.97]",
                  filter === c.id ? "!border-ink bg-ink text-white" : "hover:border-[#c9cac4]",
                )}
              >
                {c.id !== "all" && <span aria-hidden="true">{STATUS_INFO[c.id].mark}</span>}
                {c.label} <span className="font-mono">{c.n}</span>
              </button>
            ))}
          </div>
          <div className="relative ml-auto w-full sm:w-56">
            <label htmlFor="mq" className="sr-only">
              Search by machine ID
            </label>
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="mq"
              inputMode="numeric"
              className="field !h-9 !pl-9 text-sm"
              placeholder="Search machine ID"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-3 text-sm text-risk-ink">
            {error}
          </p>
        )}
        <div ref={gridRef}>
        {loading && machines.length === 0 ? (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10" aria-busy="true">
            {Array.from({ length: 20 }).map((_, i) => (
              <div key={i} className="skeleton h-[52px] rounded-xl" style={{ animationDelay: `${(i % 10) * 90}ms` }} />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <Empty title="No machines match">Try another filter or machine ID.</Empty>
        ) : (
          <ul className={cn("tiles grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10", gridSeen && "seen")}>
            {shown.map((m, i) => (
              <li key={m.machine_id} style={{ "--d": `${Math.floor(i / 10) * 45}ms` } as React.CSSProperties}>
                <Tile m={m} onOpen={() => setOpen(m.machine_id)} />
              </li>
            ))}
          </ul>
        )}
        </div>
      </section>
      </Reveal>

      <Reveal>
        <ScorePanel />
      </Reveal>

      {open !== null && <MachineDrawer machineId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
