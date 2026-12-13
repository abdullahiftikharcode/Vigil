"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { MachineDetail } from "@/components/MachineDetail";

export default function MachinePage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft size={14} aria-hidden="true" />
        Back to dashboard
      </Link>
      <div className="card">
        {Number.isInteger(id) && id > 0 ? <MachineDetail machineId={id} /> : <p role="alert">That is not a valid machine ID.</p>}
      </div>
    </div>
  );
}
