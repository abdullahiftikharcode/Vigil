import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Busy, MachineDetailSkeleton } from "@/components/Skeleton";

// Same frame as the machine page, so only the card's contents change when it arrives.
export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/" className="tap mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft size={14} aria-hidden="true" />
        Back to dashboard
      </Link>
      <Busy label="Loading machine" className="card">
        <MachineDetailSkeleton />
      </Busy>
    </div>
  );
}
