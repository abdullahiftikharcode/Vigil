// Shimmering placeholders that keep the shape of the content they stand in for, so the page
// does not jump when the real thing arrives. No hooks and no "use client": route loading.tsx
// files (server components) and client components can both render them.
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/format";

/** One shimmering block. Decorative only: the wrapper carries the busy state for screen readers. */
export function Bone({ className, style }: { className?: string; style?: CSSProperties }) {
  // Default radius only when none is given: Tailwind orders utilities by its own rules, not by class order.
  const radius = /(^|\s)rounded/.test(className ?? "") ? null : "rounded-md";
  return <span aria-hidden="true" className={cn("skeleton block", radius, className)} style={style} />;
}

/** A text line: a box as tall as the real line, with a thinner bar inside it. */
function Line({ w, lh = "h-5", bar = "h-3", className }: { w: string; lh?: string; bar?: string; className?: string }) {
  return (
    <div className={cn("flex items-center", lh, className)}>
      <Bone className={cn(bar, w)} />
    </div>
  );
}

/** Marks a region as loading. Screen readers hear the label once; the bones stay silent. */
export function Busy({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div aria-busy="true" className={className}>
      <span role="status" className="sr-only">
        {label}
      </span>
      {children}
    </div>
  );
}

/** Same footprint as SectionTitle: a 32/36px heading and a muted sub line. */
export function TitleSkeleton({ w = "w-56", sub = 1 }: { w?: string; sub?: 1 | 2 }) {
  return (
    <div className="mb-5" aria-hidden="true">
      <Line lh="h-10 sm:h-[45px]" bar="h-8 rounded-lg sm:h-9" w={cn("max-w-[75%]", w)} />
      <div className="mt-1 max-w-2xl">
        <Line lh="h-6" bar="h-3.5" w="w-[min(36rem,92%)]" />
        {sub === 2 && <Line lh="h-6" bar="h-3.5" w="w-[min(14rem,55%)]" />}
      </div>
    </div>
  );
}

function SectionHeading({ w }: { w: string }) {
  return <Line lh="h-6" bar="h-3.5" w={w} className="mb-2" />;
}

/* ---------- Work orders ---------- */

const WO_WIDTHS = [
  { who: "w-[72%]", problem: "w-[64%]", steps: ["w-[58%]", "w-[46%]", "w-[66%]"] },
  { who: "w-[66%]", problem: "w-[70%]", steps: ["w-[52%]", "w-[40%]", "w-[48%]"] },
];

function WorkOrderCardSkeleton({ i }: { i: number }) {
  const w = WO_WIDTHS[i % WO_WIDTHS.length];
  return (
    <div className="card flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Line lh="h-7" bar="h-5" w="w-24" />
        <div className="flex items-center gap-2">
          <Bone className="h-[26px] w-[104px] rounded-lg" />
          <Bone className="h-[26px] w-14 rounded-full" />
        </div>
      </div>
      <Line w={w.who} />
      <Line lh="h-[22px]" bar="h-3.5" w={w.problem} />
      <div className="flex flex-col pl-5">
        {w.steps.map((s, j) => (
          <Line key={j} lh="h-[23px]" w={s} />
        ))}
      </div>
      <Bone className="h-[26px] w-[110px] rounded-full" />
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <Line lh="h-5" w="w-40" />
        <div className="flex items-center gap-2.5">
          <Bone className="h-3 w-24" />
          <Bone className="h-9 w-[112px] rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function WorkOrdersSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <WorkOrderCardSkeleton key={i} i={i} />
      ))}
    </div>
  );
}

/* ---------- Settings ---------- */

function SettingsCardHead({ w }: { w: string }) {
  return (
    <>
      <div className="flex items-center gap-2">
        <Bone className="h-5 w-5 rounded-md" />
        <Line lh="h-7" bar="h-4" w={w} />
      </div>
      <div>
        <Line w="w-[92%]" />
        <Line w="w-[40%]" />
      </div>
    </>
  );
}

function FieldSkeleton({ label = "w-20" }: { label?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Bone className={cn("h-2.5", label)} />
      <Bone className="h-10 w-full rounded-xl" />
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-2" aria-hidden="true">
      <div className="card flex h-full flex-col gap-4">
        <SettingsCardHead w="w-52" />
        <Bone className="h-12 w-full rounded-xl" />
        <div className="grid grid-cols-2 gap-4">
          {[0, 1].map((k) => (
            <div key={k} className="flex flex-col gap-3">
              <Line w="w-28" />
              <Bone className="h-1.5 w-full rounded-full" />
            </div>
          ))}
        </div>
        <Line w="w-56" />
        <Bone className="h-1.5 w-full rounded-full" />
      </div>
      <div className="card flex h-full flex-col gap-4">
        <SettingsCardHead w="w-44" />
        <div className="grid grid-cols-2 gap-3">
          <FieldSkeleton label="w-16" />
          <FieldSkeleton label="w-24" />
          <FieldSkeleton label="w-20" />
          <FieldSkeleton label="w-24" />
        </div>
        <Bone className="h-9 w-32 rounded-xl" />
      </div>
      <div className="card flex h-full flex-col gap-4">
        <SettingsCardHead w="w-40" />
        <div className="flex flex-wrap gap-2">
          {["w-28", "w-24", "w-24", "w-32"].map((cw, k) => (
            <Bone key={k} className={cn("h-8 rounded-full", cw)} />
          ))}
        </div>
        <div className="mt-auto flex gap-2">
          <Bone className="h-10 flex-1 rounded-xl" />
          <Bone className="h-10 w-20 rounded-xl" />
        </div>
      </div>
      <div className="card flex h-full flex-col gap-4">
        <SettingsCardHead w="w-36" />
        <Bone className="h-11 w-full rounded-xl" />
        <FieldSkeleton label="w-28" />
        <FieldSkeleton label="w-32" />
      </div>
    </div>
  );
}

/* ---------- Model accuracy ---------- */

export function ModelMetricsSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden="true">
      <Line w="w-[min(40rem,90%)]" />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {["w-16", "w-12", "w-8", "w-16"].map((lw, i) => (
          <div key={i} className="card h-full !py-4">
            <Line w={lw} />
            <Line lh="h-[42px]" bar="h-8 rounded-lg" w="w-20" />
            <Line lh="h-4" bar="h-2.5" w="w-[78%]" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card h-full">
          <Line lh="h-7" bar="h-4" w="w-40" className="mb-3" />
          <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-1.5">
            <span />
            <Line w="w-24" className="justify-center" />
            <Line w="w-28" className="justify-center" />
            {[0, 1].map((r) => (
              <div key={r} className="contents">
                <Bone className="mr-2 h-3 w-16" />
                <Bone className="h-[68px] rounded-xl" />
                <Bone className="h-[68px] rounded-xl" />
              </div>
            ))}
          </div>
        </div>
        <div className="card h-full">
          <Line lh="h-7" bar="h-4" w="w-32" className="mb-3" />
          {[0, 1, 2, 3, 4].map((r) => (
            <div key={r} className="flex h-9 items-center justify-between gap-4 border-b border-line last:border-0">
              <Bone className={cn("h-3", r === 0 ? "w-10" : "w-14")} />
              <div className="flex gap-6">
                <Bone className="h-3 w-10" />
                <Bone className="h-3 w-10" />
                <Bone className="h-3 w-10" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------- Test with new sensor rows (ScorePanel) ---------- */

export function ScorePanelSkeleton() {
  return (
    <Busy label="Loading the scoring panel" className="card !rounded-[20px]">
      <div aria-hidden="true">
        <div className="mb-1 flex items-center gap-2">
          <Bone className="h-5 w-5 rounded-md" />
          <Line lh="h-7" bar="h-4" w="w-56" />
        </div>
        <Line w="w-[min(36rem,90%)]" className="mb-4" />
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-3">
            <Line w="w-[min(22rem,80%)]" />
            <Bone className="h-[142px] w-full rounded-xl" />
            <div className="flex flex-wrap gap-2">
              <Bone className="h-[26px] w-12 rounded-full" />
              <Bone className="h-[26px] w-20 rounded-full" />
              <Bone className="h-[26px] w-20 rounded-full" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Bone className="h-11 w-28 rounded-xl max-sm:w-full" />
              <Bone className="h-11 w-36 rounded-xl" />
              <Bone className="h-11 w-[72px] rounded-xl" />
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <Line w="w-24" />
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {["w-16", "w-8", "w-10", "w-12", "w-14"].map((lw, i) => (
                <div key={i}>
                  <Bone className={cn("mb-1.5 h-2.5", lw)} />
                  <Bone className="h-10 w-full rounded-xl" />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Bone className="h-9 w-40 rounded-xl" />
              <Bone className="h-2.5 w-44" />
            </div>
          </div>
        </div>
      </div>
    </Busy>
  );
}

/* ---------- Machine detail (page and drawer) ---------- */

export function MachineDetailSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden="true">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Line lh="h-[42px]" bar="h-7 rounded-lg" w="w-44" />
          <Bone className="h-[30px] w-24 rounded-lg" />
          <Bone className="h-[26px] w-28 rounded-full" />
        </div>
        <Line w="w-[min(26rem,88%)]" className="mt-1" />
      </div>

      <div>
        <SectionHeading w="w-32" />
        <div className="grid gap-2.5 sm:grid-cols-2">
          {["w-[78%]", "w-[64%]"].map((lw, i) => (
            <div key={i} className="rounded-xl border border-dashed border-[#c9cac4] bg-white p-3">
              <Line w={lw} />
              <Line w="w-[36%]" />
            </div>
          ))}
        </div>
      </div>

      <div>
        <SectionHeading w="w-40" />
        <div className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((r) => (
            <div key={r} className="grid h-5 grid-cols-[52px_1fr_44px] items-center gap-3">
              <Bone className="h-3 w-11" />
              <Bone className="h-2.5 w-full rounded-full" />
              <Bone className="ml-auto h-3 w-7" />
            </div>
          ))}
        </div>
      </div>

      <div>
        <SectionHeading w="w-36" />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="rounded-xl border border-line bg-surface px-3 py-2">
              <Line lh="h-4" bar="h-2.5" w="w-14" />
              <Line lh="h-7" bar="h-4" w="w-20" />
            </div>
          ))}
        </div>
      </div>

      <div>
        <SectionHeading w="w-36" />
        <div className="relative flex flex-col gap-3 border-l border-line pl-5">
          {["w-32", "w-40", "w-28"].map((lw, i) => (
            <div key={i} className="relative">
              <Bone className="absolute -left-[31px] top-0.5 h-6 w-6 rounded-full" />
              <Line w={lw} />
              <Line lh="h-4" bar="h-2.5" w="w-28" />
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5 border-t border-line pt-4">
        <Bone className="h-11 w-48 rounded-xl" />
        <Bone className="h-11 w-56 rounded-xl" />
      </div>
    </div>
  );
}

/* ---------- Ask Vigil chat ---------- */

export function ChatSkeleton() {
  return (
    <Busy
      label="Loading the chat"
      className="card !rounded-[20px] flex h-[clamp(420px,calc(100dvh-262px),720px)] flex-col gap-3 p-4 sm:h-[clamp(430px,calc(100dvh-245px),740px)] sm:gap-4 sm:p-5"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2.5" aria-hidden="true">
        <Bone className="h-3.5 w-14" />
        <Bone className="h-10 min-w-0 flex-1 rounded-xl sm:w-[200px] sm:flex-none" />
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <Bone className="h-9 w-[110px] rounded-xl" />
          <Bone className="ml-auto h-9 w-[98px] rounded-xl sm:ml-0" />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-start justify-center gap-3 py-2 sm:py-6" aria-hidden="true">
        <Line lh="h-7" bar="h-4" w="w-[min(25rem,88%)]" className="w-full" />
        <Line w="w-[min(19rem,72%)]" className="w-full" />
        <div className="flex w-full flex-wrap gap-2">
          {["w-[19rem]", "w-[17rem]", "w-36", "w-[23rem]", "w-[21rem]"].map((cw, i) => (
            <Bone key={i} className={cn("h-9 max-w-full rounded-full", cw)} />
          ))}
        </div>
      </div>
      <div className="flex shrink-0 items-end gap-2.5" aria-hidden="true">
        <Bone className="h-11 min-w-0 flex-1 rounded-xl" />
        <Bone className="h-11 w-11 rounded-xl" />
        <Bone className="h-11 w-11 rounded-xl" />
      </div>
    </Busy>
  );
}
