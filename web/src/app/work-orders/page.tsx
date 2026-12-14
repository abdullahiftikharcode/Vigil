"use client";

import Link from "next/link";
import { useState } from "react";
import { BellRing, Check, ChevronDown, RotateCcw } from "lucide-react";
import { Collapse, Reveal } from "@/components/Motion";
import { Empty, PriorityBadge, SectionTitle } from "@/components/ui";
import { api } from "@/lib/api";
import { cn, fmtDate, machineLabel } from "@/lib/format";
import { useVigil } from "@/lib/store";
import { WakeStatus } from "@/components/WakeStatus";
import type { WorkOrder } from "@/lib/types";

function Cites({ wo }: { wo: WorkOrder }) {
  const [cite, setCite] = useState(0);
  const [open, setOpen] = useState(false);
  if (!wo.citations.length) return null;
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {wo.citations.map((c, i) => (
          <button
            key={i}
            type="button"
            className="tap chip cursor-pointer bg-pill"
            aria-expanded={open && cite === i}
            onClick={() => {
              if (open && cite === i) setOpen(false);
              else {
                setCite(i);
                setOpen(true);
              }
            }}
          >
            Manual p. {c.page}
            <ChevronDown size={12} aria-hidden="true" className={cn("transition-transform duration-200", open && cite === i && "rotate-180")} />
          </button>
        ))}
      </div>
      <Collapse open={open}>
        <p className="mt-2 rounded-xl border-l-2 border-ink bg-surface px-3 py-2 text-sm">{wo.citations[cite].snippet}</p>
      </Collapse>
    </div>
  );
}

export default function WorkOrdersPage() {
  const { workOrders, loading, updateWorkOrder } = useVigil();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggleStatus(wo: WorkOrder) {
    setBusyId(wo.id);
    try {
      const next = wo.status === "open" ? "done" : "open";
      const updated = await api.setWorkOrderStatus(wo.id, next);
      updateWorkOrder(updated);
    } finally {
      setBusyId(null);
    }
  }
  return (
    <div className="pt-4">
      <SectionTitle sub="Created from a machine's prediction and the manual steps. High priority orders alert the supervisor.">
        Work orders
      </SectionTitle>
      {loading && workOrders.length === 0 ? (
        <div className="flex flex-col gap-4">
          <WakeStatus className="self-start" />
          <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
            <div className="skeleton h-48 rounded-2xl" />
            <div className="skeleton h-48 rounded-2xl" />
          </div>
        </div>
      ) : workOrders.length === 0 ? (
        <Empty title="No work orders yet">Open a machine at risk and choose Create work order, or ask Vigil about a fault.</Empty>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {workOrders.map((wo, i) => (
            <Reveal as="li" key={wo.id} delay={(i % 6) * 70}>
            <div className="card card-hover flex h-full flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-mono text-xl font-medium">{wo.id}</h2>
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={wo.priority} />
                  <span className={cn("chip", wo.status === "open" ? "bg-pill" : "bg-surface text-muted")}>
                    {wo.status === "open" ? "Open" : "Done"}
                  </span>
                </div>
              </div>
              <p className="text-sm text-muted">
                <Link href={`/machines/${wo.machine_id}`} className="tap font-mono font-medium text-ink underline underline-offset-4">
                  {machineLabel(wo.machine_id)}
                </Link>
                {wo.likely_component ? ` · ${wo.likely_component}` : ""} · assigned to <span className="text-ink">{wo.assigned_to}</span>
              </p>
              <p className="text-[15px]">{wo.problem}</p>
              <ol className="list-decimal pl-5 text-sm leading-relaxed">
                {wo.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
              <Cites wo={wo} />
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[13px]">
                <span className="inline-flex items-center gap-2 font-medium">
                  <BellRing size={15} aria-hidden="true" />
                  {wo.alert_sent ? "Alert sent to supervisor" : "No alert sent"}
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs text-muted">{fmtDate(wo.created_at)}</span>
                  <button
                    type="button"
                    onClick={() => void toggleStatus(wo)}
                    disabled={busyId === wo.id}
                    className="btn btn-sm"
                  >
                    {wo.status === "open" ? (
                      <>
                        <Check size={14} aria-hidden="true" />
                        Mark done
                      </>
                    ) : (
                      <>
                        <RotateCcw size={14} aria-hidden="true" />
                        Reopen
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
            </Reveal>
          ))}
        </ul>
      )}
    </div>
  );
}
