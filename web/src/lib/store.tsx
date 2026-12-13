"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { api, demoStore, startKeepAlive, wakeStore } from "./api";
import type { Health, Machine, Metrics, WorkOrder } from "./types";

type State = {
  machines: Machine[];
  asOf: string | null;
  source: string | null;
  workOrders: WorkOrder[];
  metrics: Metrics | null;
  health: Health | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  applyScored: (m: Machine[]) => void;
  addWorkOrder: (w: WorkOrder) => void;
  updateWorkOrder: (w: WorkOrder) => void;
};

const Ctx = createContext<State | null>(null);
const REFRESH_MS = 30000;

export function VigilProvider({ children }: { children: React.ReactNode }) {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [asOf, setAsOf] = useState<string | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const [m, w, mt, h] = await Promise.all([api.machines(), api.workOrders(), api.metrics(), api.health()]);
      setMachines(m.machines);
      setAsOf(m.as_of);
      setSource(m.source);
      setWorkOrders(w.work_orders);
      setMetrics(mt);
      setHealth(h);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load data");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial load plus polling every 30 seconds.
    const first = setTimeout(() => void refresh(), 0);
    const t = setInterval(() => void refresh(), REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [refresh]);

  // Keep the API awake only while the tab is visible.
  useEffect(() => startKeepAlive(), []);

  // When the API comes back after a gap (demo data or a reconnect), load the real data.
  const phase = useSyncExternalStore(wakeStore.subscribe, () => wakeStore.get().phase, () => wakeStore.getServer().phase);
  const prevPhase = useRef(phase);
  useEffect(() => {
    if (prevPhase.current !== "ready" && phase === "ready" && !busy.current) void refresh();
    prevPhase.current = phase;
  }, [phase, refresh]);

  const applyScored = useCallback((scored: Machine[]) => {
    setMachines((cur) => {
      const ids = new Set(scored.map((s) => s.machine_id));
      return [...cur.filter((m) => !ids.has(m.machine_id)), ...scored].sort((a, b) => b.failure_prob - a.failure_prob);
    });
  }, []);

  const addWorkOrder = useCallback((w: WorkOrder) => setWorkOrders((cur) => [w, ...cur.filter((x) => x.id !== w.id)]), []);

  const updateWorkOrder = useCallback(
    (w: WorkOrder) => setWorkOrders((cur) => cur.map((x) => (x.id === w.id ? w : x))),
    [],
  );

  const value = useMemo(
    () => ({ machines, asOf, source, workOrders, metrics, health, loading, error, refresh, applyScored, addWorkOrder, updateWorkOrder }),
    [machines, asOf, source, workOrders, metrics, health, loading, error, refresh, applyScored, addWorkOrder, updateWorkOrder],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useVigil(): State {
  const v = useContext(Ctx);
  if (!v) throw new Error("useVigil must be used inside VigilProvider");
  return v;
}

export function useDemo(): boolean {
  return useSyncExternalStore(demoStore.subscribe, demoStore.get, demoStore.getServer);
}

/** Readiness of the API (waking up, ready, or gave up), plus the quiet "reconnecting" flag. */
export function useWake() {
  return useSyncExternalStore(wakeStore.subscribe, wakeStore.get, wakeStore.getServer);
}
