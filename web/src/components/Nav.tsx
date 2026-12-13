"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Database } from "lucide-react";
import { LogoMark } from "./ui";
import { useDemo } from "@/lib/store";
import { cn } from "@/lib/format";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/work-orders", label: "Work orders" },
  { href: "/model", label: "Model" },
];

export function Nav() {
  const path = usePathname();
  const demo = useDemo();
  return (
    <header className="sticky top-3 z-30 px-3 pt-3 sm:px-6">
      <nav
        aria-label="Main"
        className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border border-line bg-white px-3 py-2 shadow-[0_4px_16px_-8px_rgba(31,32,28,0.14)] sm:px-5"
      >
        <Link href="/" className="flex items-center gap-2.5 text-xl font-semibold tracking-[-0.03em]">
          <LogoMark />
          vigil
        </Link>
        <ul className="order-3 flex w-full justify-center gap-6 border-t border-line pt-2 text-sm font-medium sm:order-none sm:w-auto sm:border-0 sm:pt-0 sm:text-[15px]">
          {LINKS.map((l) => {
            const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("rounded-md px-1 py-1", active ? "text-ink underline decoration-2 underline-offset-8" : "text-muted hover:text-ink")}
                >
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-2">
          {demo && (
            <span className="chip bg-pill" title="The API is not reachable, so the app shows sample data">
              <Database size={12} aria-hidden="true" />
              Demo data
            </span>
          )}
          <Link href="/ask" className="btn btn-primary">
            Ask Vigil
          </Link>
        </div>
      </nav>
    </header>
  );
}
