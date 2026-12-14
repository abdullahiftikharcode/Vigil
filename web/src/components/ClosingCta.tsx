"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, ClipboardList, FlaskConical } from "lucide-react";
import type { ReactNode } from "react";
import { Reveal } from "./Motion";
import { Ribbon } from "./Ribbon";

type Action = { href: string; label: string; icon?: ReactNode };
type Copy = { title: string; sub: string; secondary: Action; primary: Action };

const toOrders: Action = { href: "/work-orders", label: "Open work orders", icon: <ClipboardList size={16} aria-hidden="true" /> };
const toDashboard: Action = { href: "/", label: "Back to dashboard", icon: <ArrowLeft size={16} aria-hidden="true" /> };
const toAsk: Action = { href: "/ask", label: "Ask Vigil" };

/** One closing line per page, each pointing at the next useful step. */
function copyFor(path: string): Copy {
  const machine = path.match(/^\/machines\/(\d+)/)?.[1];
  if (machine)
    return {
      title: "Not sure what to check first?",
      sub: "Vigil walks the technician through the fix in Urdu or English, with the manual page for every step.",
      secondary: toOrders,
      primary: { href: `/ask?machine=${machine}`, label: "Ask about this machine" },
    };
  if (path.startsWith("/work-orders"))
    return {
      title: "Every fix written down, assigned and tracked.",
      sub: "Vigil turns a risky reading or a chat answer into a work order with steps and manual pages.",
      secondary: toDashboard,
      primary: toAsk,
    };
  if (path.startsWith("/model"))
    return {
      title: "A model you can check, not just trust.",
      sub: "Scores come with the reasons behind them. Test it with your own sensor rows above.",
      secondary: { href: "#score-title", label: "Test with new rows", icon: <FlaskConical size={16} aria-hidden="true" /> },
      primary: toAsk,
    };
  if (path.startsWith("/settings"))
    return {
      title: "Alerts that reach the right person on the floor.",
      sub: "Risk alerts go to Telegram and WhatsApp, and work orders rotate across your technicians.",
      secondary: toDashboard,
      primary: toAsk,
    };
  if (path.startsWith("/ask"))
    return {
      title: "Every answer can become a work order.",
      sub: "Create one from any answer, then track it with the rest of the floor's fixes.",
      secondary: toDashboard,
      primary: { ...toOrders, icon: undefined },
    };
  return {
    title: "Know which machine will fail next, a day before it does.",
    sub: "Ask in Urdu, Roman Urdu or English. Vigil answers from the manual and writes the work order.",
    secondary: toOrders,
    primary: toAsk,
  };
}

export function ClosingCta() {
  const c = copyFor(usePathname());
  return (
    <section aria-labelledby="cta-title" className="relative mx-auto w-full max-w-[1180px] px-4 pb-16 sm:px-6 sm:py-16">
      <Ribbon />

      <Reveal className="relative z-10 -mt-7 sm:mt-0">
      <div className="relative mx-auto w-full max-w-[720px] overflow-hidden rounded-2xl border border-line bg-white px-6 py-12 text-center shadow-[0_1px_3px_rgba(31,32,28,0.08),0_24px_48px_-28px_rgba(31,32,28,0.25)] sm:px-12 sm:py-16">
        <div className="cta-grid" aria-hidden="true" />
        <div className="relative">
          <h2 id="cta-title" className="mx-auto max-w-[540px] text-balance text-[32px] font-medium leading-[1.08] tracking-[-0.03em] sm:text-[44px]">
            {c.title}
          </h2>
          <p className="mx-auto mt-3 max-w-[460px] text-balance text-muted sm:text-lg">
            {c.sub}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            <Link href={c.secondary.href} className="btn">
              {c.secondary.icon}
              {c.secondary.label}
            </Link>
            <Link href={c.primary.href} className="btn btn-primary">
              {c.primary.icon}
              {c.primary.label}
            </Link>
          </div>
        </div>
      </div>
      </Reveal>
    </section>
  );
}
