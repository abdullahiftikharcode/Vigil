"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Database } from "lucide-react";
import { LogoMark } from "./ui";
import { useDemo, useWake } from "@/lib/store";
import { cn } from "@/lib/format";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/work-orders", label: "Work orders" },
  { href: "/model", label: "Model" },
  { href: "/settings", label: "Settings" },
];

export function Nav() {
  const path = usePathname();
  const demo = useDemo();
  const wake = useWake();
  const list = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const isActive = (href: string) => (href === "/" ? path === "/" || path.startsWith("/machines") : path.startsWith(href));

  // Slide the underline to the active link (transform only, set imperatively).
  useEffect(() => {
    const place = (animate: boolean) => {
      const ul = list.current;
      const b = bar.current;
      if (!ul || !b) return;
      const idx = LINKS.findIndex((l) => isActive(l.href));
      const a = idx >= 0 ? (ul.children[idx].firstElementChild as HTMLElement) : null;
      b.style.transition = animate ? "" : "none";
      if (!a) {
        b.style.opacity = "0";
        return;
      }
      b.style.opacity = "1";
      b.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth})`;
    };
    place(bar.current?.dataset.ready === "1");
    if (bar.current) bar.current.dataset.ready = "1";
    const r = () => place(false);
    window.addEventListener("resize", r);
    void document.fonts?.ready.then(r);
    return () => window.removeEventListener("resize", r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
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
        <ul ref={list} className="relative order-3 flex w-full justify-center gap-6 border-t border-line pt-2 text-sm font-medium sm:order-none sm:w-auto sm:border-0 sm:pt-0 sm:text-[15px]">
          {LINKS.map((l) => {
            const active = isActive(l.href);
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={cn("block rounded-md px-1 py-1 transition-colors duration-200", active ? "text-ink" : "text-muted hover:text-ink")}
                >
                  {l.label}
                </Link>
              </li>
            );
          })}
          <span ref={bar} aria-hidden="true" className="nav-bar" />
        </ul>
        <div className="flex items-center gap-2">
          {wake.reconnecting && !demo && (
            <span role="status" className="chip text-muted">
              <span className="wake-dot" aria-hidden="true" />
              Reconnecting…
            </span>
          )}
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
