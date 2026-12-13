"use client";

import { useMemo, useState } from "react";
import { RefreshCw, Search, TrendingUp } from "lucide-react";
import { STATUS_INFO, cn, fmtDate, machineLabel, numberWord, pct } from "@/lib/format";
import { useVigil } from "@/lib/store";
import type { Machine, Status } from "@/lib/types";
import { MachineDrawer } from "./Drawer";
import { ScorePanel } from "./ScorePanel";
import { Empty } from "./ui";

function Hero({ total, red }: { total: number; red: number }) {
  const pill = red === 0 ? "None" : numberWord(red);
  return (
    <header className="flex flex-col items-center gap-4 pb-2 pt-8 text-center sm:pt-12">
      <span className="rounded-[10px] border border-line bg-white px-3 py-1.5 text-[13px] font-medium">Factory floor · live view</span>
      <h1 className="text-[40px] font-medium leading-[1.05] tracking-[-0.04em] sm:text-[64px]">
        {total || "Your"} machines watched.
        <br />
        <span className="inline-flex items-center gap-2 rounded-[18px] bg-pill px-3 pb-1 pr-4 sm:gap-3 sm:px-3">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#7FB2FF] sm:h-12 sm:w-12" aria-hidden="true">
            <TrendingUp className="h-5 w-5 text-white sm:h-7 sm:w-7" strokeWidth={2.6} />
          </span>
          {pill}
        </span>{" "}
        {red === 1 ? "needs" : "need"} you today.
      </h1>
      <p className="max-w-[640px] text-base text-muted sm:text-lg">
        Vigil predicts failures 24 hours ahead, answers in Urdu or English, and writes the work order for you.
      </p>
    </header>
  );
}

function Stat({ label, value, note, tone, text }: { label: string; value: string; note: string; tone?: string; text?: boolean }) {
  return (
    <div className="card !px-5 !py-4">
      <div className="text-sm text-muted">{label}</div>
      <div
        className={cn(
          "flex items-center font-medium tracking-[-0.04em]",
          text ? "h-[56px] text-lg text-muted sm:h-[60px]" : "h-[56px] text-[36px] leading-tight sm:h-[60px] sm:text-[40px]",
          tone,
        )}
      >
        {value}
      </div>
      <div className="text-xs text-muted">{note}</div>
    </div>
  );
}

function Tile({ m, onOpen }: { m: Machine; onOpen: () => void }) {
  const s = STATUS_INFO[m.status];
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
        "flex flex-col gap-0.5 rounded-xl border px-2.5 py-2 text-left transition-transform duration-200 ease-[var(--ease)] hover:-translate-y-0.5 active:scale-[0.97]",
        skin,
      )}
    >
      <span className="font-mono text-xs">{machineLabel(m.machine_id)}</span>
      <span className={cn("text-xs font-semibold", s.cls)}>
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
      <Hero total={machines.length} red={counts.red} />

      <section aria-label="Summary" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat label="Machines at risk" value={String(counts.red + counts.yellow)} note={`${counts.red} risk, ${counts.yellow} watch`} />
        <Stat label="Predicted failures, next 24h" value={String(counts.red)} note="Machines in the risk band" tone={counts.red ? "text-risk-ink" : undefined} />
        <Stat label="Open work orders" value={String(openWo)} note={`${workOrders.length} in total`} />
        <Stat label="Model F1" value={f1 ?? "Not trained yet"} text={!f1} note={f1 ? "From the held-out test months" : "Appears when the model is merged"} />
      </section>

      <section aria-labelledby="grid-title" className="card !rounded-[20px]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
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
                "Loading..."
              )}
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={doRefresh} aria-label="Refresh machines now">
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
            Refresh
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
                  "chip h-9 cursor-pointer px-3.5 text-[13px] transition-transform duration-200 ease-[var(--ease)] active:scale-[0.97]",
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
        {loading && machines.length === 0 ? (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10" aria-busy="true">
            {Array.from({ length: 20 }).map((_, i) => (
              <div key={i} className="h-[52px] animate-pulse rounded-xl bg-surface" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <Empty title="No machines match">Try another filter or machine ID.</Empty>
        ) : (
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
            {shown.map((m) => (
              <li key={m.machine_id} className="contents">
                <Tile m={m} onOpen={() => setOpen(m.machine_id)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <ScorePanel />

      {open !== null && <MachineDrawer machineId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
