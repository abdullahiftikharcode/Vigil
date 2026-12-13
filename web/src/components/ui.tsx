import { Reveal } from "./Motion";
import { STATUS_INFO, cn, pct } from "@/lib/format";
import type { Status } from "@/lib/types";

export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 26 26" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="22" height="22" rx="7" fill="#A7F374" stroke="#1F201C" strokeWidth="2" />
      <path d="M8 13h3l2-4 2 8 2-4h1" stroke="#1F201C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Shape + label + color, never color alone. */
export function StatusBadge({ status, prob, size = "md" }: { status: Status; prob?: number; size?: "sm" | "md" }) {
  const s = STATUS_INFO[status];
  const bg = status === "red" ? "bg-red-50 border-red-200" : status === "yellow" ? "bg-amber-50 border-amber-200" : "bg-emerald-50 border-emerald-200";
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-lg border font-semibold", bg, s.cls, size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm")}
    >
      <span aria-hidden="true">{s.mark}</span>
      {s.label}
      {prob !== undefined && <span className="font-mono font-medium">{pct(prob)}</span>}
    </span>
  );
}

export function SectionTitle({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <Reveal className="mb-5">
      <h1 className="text-[32px] font-medium leading-tight tracking-[-0.03em] sm:text-[36px]">{children}</h1>
      {sub && <p className="mt-1 max-w-2xl text-muted">{sub}</p>}
    </Reveal>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-[#c9cac4] bg-white/70 p-8 text-center">
      <p className="text-lg font-medium tracking-tight">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-muted">{children}</p>}
    </div>
  );
}

export function PriorityBadge({ priority }: { priority: "low" | "medium" | "high" }) {
  const map = {
    high: "bg-red-50 border-red-200 text-risk-ink",
    medium: "bg-amber-50 border-amber-200 text-watch-ink",
    low: "bg-emerald-50 border-emerald-200 text-ok-ink",
  } as const;
  const mark = { high: "■", medium: "▲", low: "●" }[priority];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold", map[priority])}>
      <span aria-hidden="true">{mark}</span>
      {priority[0].toUpperCase() + priority.slice(1)} priority
    </span>
  );
}
