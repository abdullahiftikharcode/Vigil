"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, MessageCircle, Wrench, XOctagon } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDate, machineLabel, pct } from "@/lib/format";
import type { HistoryEvent, Machine, WorkOrder } from "@/lib/types";
import { useVigil } from "@/lib/store";
import { Empty, StatusBadge } from "./ui";
import { WakeStatus } from "./WakeStatus";

const KIND = {
  error: { label: "Error", Icon: AlertTriangle },
  maint: { label: "Maintenance", Icon: Wrench },
  failure: { label: "Failure", Icon: XOctagon },
} as const;

export function MachineDetail({ machineId, headingId }: { machineId: number; headingId?: string }) {
  const { machines, addWorkOrder } = useVigil();
  const [machine, setMachine] = useState<Machine | null>(null);
  const [history, setHistory] = useState<HistoryEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<WorkOrder | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    api
      .machine(machineId)
      .then((r) => {
        if (!live) return;
        setMachine(r.machine);
        setHistory(r.history);
        setError(null);
        setCreated(null);
        setLoaded(machineId);
      })
      .catch((e: Error) => {
        if (!live) return;
        setError(e.message);
        setLoaded(machineId);
      });
    return () => {
      live = false;
    };
  }, [machineId]);

  const shown = machine && machine.machine_id === machineId ? machine : machines.find((m) => m.machine_id === machineId) ?? null;

  async function createWo() {
    setCreating(true);
    setCreateError(null);
    try {
      const wo = await api.createWorkOrder(machineId);
      addWorkOrder(wo);
      setCreated(wo);
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : "Could not create the work order");
    } finally {
      setCreating(false);
    }
  }

  if (!shown) {
    return (
      loaded === machineId ? (
        <div role="alert">
          <Empty title={`Machine ${machineId} was not found`}>{error ?? "Check the ID, or pick a machine from the dashboard."}</Empty>
        </div>
      ) : (
        <div className="flex flex-col gap-3" aria-busy="true">
          <WakeStatus className="self-start" />
          <div className="skeleton h-8 w-48 rounded-lg" />
          <div className="skeleton h-24 rounded-xl" />
          <div className="skeleton h-24 rounded-xl" />
        </div>
      )
    );
  }

  const probs = Object.entries(shown.component_probs ?? {}).sort((a, b) => b[1] - a[1]);
  const snap = shown.sensor_snapshot;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 id={headingId} className="text-[28px] font-medium tracking-[-0.03em]">
            Machine {machineId} <span className="font-mono text-base text-muted">{machineLabel(machineId)}</span>
          </h2>
          <StatusBadge status={shown.status} prob={shown.failure_prob} />
          {shown.likely_component && <span className="chip bg-pill">{shown.likely_component} likely</span>}
        </div>
        <p className="mt-1 text-sm text-muted">
          Chance of failure in the next 24 hours: <span className="font-mono text-ink">{pct(shown.failure_prob)}</span>. Scored{" "}
          <span className="font-mono">{fmtDate(shown.as_of)}</span>.
        </p>
      </div>

      <section aria-labelledby="why">
        <h3 id="why" className="mb-2 text-base font-semibold tracking-tight">
          Why Vigil says this
        </h3>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {shown.reasons.map((r, i) => (
            <li key={i} className="flex items-start justify-between gap-2 rounded-xl border border-dashed border-[#c9cac4] bg-white p-3 text-sm leading-snug">
              <span>{r.text}</span>
              {r.change_pct != null && Number.isFinite(r.change_pct) && (
                <span className="shrink-0 font-mono text-xs text-muted">
                  {r.change_pct > 0 ? "+" : ""}
                  {Math.round(r.change_pct)}%
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {probs.length > 0 && (
        <section aria-labelledby="comp">
          <h3 id="comp" className="mb-2 text-base font-semibold tracking-tight">
            Which part is most likely
          </h3>
          <ul className="flex flex-col gap-2">
            {probs.map(([c, p]) => (
              <li key={c} className="grid grid-cols-[52px_1fr_44px] items-center gap-3 text-sm">
                <span className="font-mono">{c}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-surface ring-1 ring-line" role="img" aria-label={`${c} ${pct(p)}`}>
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${Math.max(2, Math.round(p * 100))}%`, background: c === shown.likely_component ? "#1F201C" : "#9ea099" }}
                  />
                </span>
                <span className="text-right font-mono">{pct(p)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="snap">
        <h3 id="snap" className="mb-2 text-base font-semibold tracking-tight">
          Latest sensor reading
        </h3>
        <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {(
            [
              ["Voltage", snap.volt, "V"],
              ["Rotation", snap.rotate, "rpm"],
              ["Pressure", snap.pressure, "psi"],
              ["Vibration", snap.vibration, "mm/s"],
            ] as const
          ).map(([k, v, u]) => (
            <div key={k} className="rounded-xl border border-line bg-surface px-3 py-2">
              <dt className="text-xs text-muted">{k}</dt>
              <dd className="font-mono text-lg">
                {v} <span className="text-xs text-muted">{u}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="hist">
        <h3 id="hist" className="mb-2 text-base font-semibold tracking-tight">
          History, last 90 days
        </h3>
        {history.length === 0 ? (
          <p className="text-sm text-muted">No errors, repairs or failures recorded.</p>
        ) : (
          <ol className="relative flex flex-col gap-3 border-l border-line pl-5">
            {history.map((h, i) => {
              const k = KIND[h.kind];
              return (
                <li key={i} className="relative text-sm">
                  <span className="absolute -left-[31px] top-0.5 grid h-6 w-6 place-items-center rounded-full border border-line bg-white">
                    <k.Icon size={13} aria-hidden="true" />
                  </span>
                  <span className="font-medium">{k.label}</span> <span className="font-mono">{h.detail}</span>
                  <div className="font-mono text-xs text-muted">{fmtDate(h.datetime)}</div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="flex flex-col gap-3 border-t border-line pt-4">
        <div className="flex flex-wrap gap-2.5">
          <button type="button" className="btn btn-primary" onClick={createWo} disabled={creating || !!created}>
            <Wrench size={16} aria-hidden="true" />
            {creating ? "Creating..." : "Create work order"}
          </button>
          <Link href={`/ask?machine=${machineId}`} className="btn">
            <MessageCircle size={16} aria-hidden="true" />
            Ask about this machine
          </Link>
        </div>
        {createError && (
          <p role="alert" className="text-sm text-risk-ink">
            {createError}
          </p>
        )}
        {created && (
          <p role="status" className="flex flex-wrap items-center gap-1.5 text-sm">
            <CheckCircle2 size={16} className="text-ok-ink" aria-hidden="true" />
            <span>
              <span className="font-mono">{created.id}</span> created, assigned to {created.assigned_to}
              {created.alert_sent ? ". Alert sent to supervisor." : "."}
            </span>
            <Link href="/work-orders" className="tap font-medium underline underline-offset-4">
              View work orders
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
