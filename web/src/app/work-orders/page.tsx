"use client";

import Link from "next/link";
import { useState } from "react";
import { BellRing, ChevronDown } from "lucide-react";
import { Empty, PriorityBadge, SectionTitle } from "@/components/ui";
import { cn, fmtDate, machineLabel } from "@/lib/format";
import { useVigil } from "@/lib/store";
import type { WorkOrder } from "@/lib/types";

function Cites({ wo }: { wo: WorkOrder }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!wo.citations.length) return null;
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {wo.citations.map((c, i) => (
          <button
            key={i}
            type="button"
            className="chip cursor-pointer bg-pill"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
          >
            Manual p. {c.page}
            <ChevronDown size={12} aria-hidden="true" className={cn("transition-transform duration-200", open === i && "rotate-180")} />
          </button>
        ))}
      </div>
      {open !== null && wo.citations[open] && (
        <p className="rise mt-2 rounded-xl border-l-2 border-ink bg-surface px-3 py-2 text-sm">{wo.citations[open].snippet}</p>
      )}
    </div>
  );
}

export default function WorkOrdersPage() {
  const { workOrders, loading } = useVigil();
  return (
    <div className="pt-4">
      <SectionTitle sub="Created from a machine's prediction and the manual steps. High priority orders alert the supervisor.">
        Work orders
      </SectionTitle>
      {loading && workOrders.length === 0 ? (
        <p className="text-muted" role="status">
          Loading work orders...
        </p>
      ) : workOrders.length === 0 ? (
        <Empty title="No work orders yet">Open a machine at risk and choose Create work order, or ask Vigil about a fault.</Empty>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {workOrders.map((wo) => (
            <li key={wo.id} className="card flex flex-col gap-3">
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
                <Link href={`/machines/${wo.machine_id}`} className="font-mono font-medium text-ink underline underline-offset-4">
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
                <span className="font-mono text-xs text-muted">{fmtDate(wo.created_at)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
