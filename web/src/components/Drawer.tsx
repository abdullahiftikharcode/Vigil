"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, X } from "lucide-react";
import { MachineDetail } from "./MachineDetail";

export function MachineDrawer({ machineId, onClose }: { machineId: number; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [closing, setClosing] = useState(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  const requestClose = useCallback(() => {
    setClosing(true);
    setTimeout(() => onCloseRef.current(), 220);
  }, []);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
      if (e.key === "Tab") {
        // Keep keyboard focus inside the panel while it is open.
        const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]):not([tabindex="-1"]), input, select, textarea') ?? []);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        const cur = document.activeElement;
        if (!panelRef.current?.contains(cur)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && cur === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && cur === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus?.();
    };
  }, [requestClose]);

  return (
    <div className="fixed inset-0 z-40">
      <button type="button" aria-label="Close machine panel" tabIndex={-1} onClick={requestClose} className={`absolute inset-0 bg-[rgba(31,32,28,0.32)] ${closing ? "backdrop-out" : "backdrop-in"}`} />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className={`${closing ? "drawer-out" : "drawer-in"} absolute right-0 top-0 flex h-full w-full max-w-[560px] flex-col bg-white shadow-[-12px_0_40px_-16px_rgba(31,32,28,0.3)]`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3">
          <Link href={`/machines/${machineId}`} className="tap inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
            <ExternalLink size={14} aria-hidden="true" />
            Open full page
          </Link>
          <button ref={closeRef} type="button" aria-label="Close machine panel" onClick={requestClose} className="btn btn-sm w-9 !px-0">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <MachineDetail machineId={machineId} headingId="drawer-title" />
        </div>
      </aside>
    </div>
  );
}
