"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Database, Menu, X } from "lucide-react";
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
  const navRef = useRef<HTMLElement>(null);
  // The phone menu remembers the page it was opened on, so moving to another page closes it.
  const [menuAt, setMenuAt] = useState<string | null>(null);
  const menuOpen = menuAt === path;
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

  // Phone menu: Escape or a tap outside closes it.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuAt(null);
    };
    const onDown = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setMenuAt(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-3 z-30 px-3 pt-3 sm:px-6">
      <nav
        ref={navRef}
        aria-label="Main"
        className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-x-2 rounded-2xl border border-line bg-white px-3 py-2 shadow-[0_4px_16px_-8px_rgba(31,32,28,0.14)] sm:gap-x-4 sm:px-5"
      >
        <Link href="/" className="tap flex items-center gap-2.5 text-xl font-semibold tracking-[-0.03em]">
          <LogoMark />
          vigil
        </Link>
        <ul ref={list} className="relative hidden gap-6 text-[15px] font-medium sm:flex">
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
            <span role="status" className="chip text-muted" title="Reconnecting to the server">
              <span className="wake-dot" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Reconnecting…</span>
            </span>
          )}
          {demo && (
            <span className="chip bg-pill" title="The API is not reachable, so the app shows sample data">
              <Database size={12} aria-hidden="true" className="hidden sm:block" />
              <span className="sm:hidden">Demo</span>
              <span className="hidden sm:inline">Demo data</span>
            </span>
          )}
          <Link href="/ask" className="btn btn-primary">
            Ask Vigil
          </Link>
          <button
            type="button"
            className="btn !w-11 !px-0 sm:!hidden"
            aria-expanded={menuOpen}
            aria-controls="nav-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuAt(menuOpen ? null : path)}
          >
            {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
        <div id="nav-menu" className="accordion w-full sm:!hidden" data-open={menuOpen} inert={!menuOpen}>
          <div className="min-h-0 overflow-hidden">
            <ul className="mt-2 flex flex-col gap-0.5 border-t border-line pt-2 pb-1">
              {LINKS.map((l) => {
                const active = isActive(l.href);
                return (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMenuAt(null)}
                      className={cn(
                        "flex h-11 items-center justify-between rounded-xl px-3 text-[15px] font-medium transition-colors duration-200",
                        active ? "bg-surface text-ink" : "text-muted hover:bg-surface hover:text-ink",
                      )}
                    >
                      {l.label}
                      {active && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-lime ring-1 ring-ink/70" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </nav>
    </header>
  );
}
