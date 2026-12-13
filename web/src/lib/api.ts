// Typed client for the Vigil API (_shared/api-contract.md).
// Mock mode: NEXT_PUBLIC_USE_MOCK=1 always uses demo data. Otherwise a network failure
// falls back to demo data and flips the "Demo data" chip on; the next call retries the API.
import { mock } from "./mock";
import type {
  ChatAnswer,
  ConfigResponse,
  ErrorRow,
  Health,
  HistoryEvent,
  Machine,
  MachinesResponse,
  ManualInfo,
  ManualsResponse,
  Metrics,
  RuntimeConfig,
  SensorRow,
  WahaStatus,
  WorkOrder,
} from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
export const FORCE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "1";

const WAKE_DEADLINE_MS = 90000; // how long we wait for the service to come up before showing demo data
const PROBE_TIMEOUT_MS = 20000;
const KEEPALIVE_MS = 4 * 60 * 1000;
const SLOW_PING_MS = 1500; // a visibility ping slower than this shows the small "Reconnecting" hint
const COOLDOWN_MS = 20000;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Demo flag as a tiny external store so any component can show the chip.
let demo = FORCE_MOCK;
let downUntil = 0;
const listeners = new Set<() => void>();
function setDemo(v: boolean) {
  if (demo === v) return;
  demo = v;
  listeners.forEach((l) => l());
}
export const demoStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  get: () => demo,
  getServer: () => FORCE_MOCK,
};

// ---------------------------------------------------------------------------
// Readiness: the API scales to zero and may need up to a minute to wake. Until it answers
// /api/health we wait (never fall back to demo data early). After WAKE_DEADLINE_MS we give up.
// ---------------------------------------------------------------------------
export type WakePhase = "waking" | "ready" | "offline";
export type WakeState = { phase: WakePhase; since: number | null; reconnecting: boolean };

const WAKE_SERVER: WakeState = { phase: FORCE_MOCK ? "ready" : "waking", since: null, reconnecting: false };
let wake: WakeState = WAKE_SERVER;
const wakeListeners = new Set<() => void>();
function setWake(patch: Partial<WakeState>) {
  wake = { ...wake, ...patch };
  wakeListeners.forEach((l) => l());
}
export const wakeStore = {
  subscribe(l: () => void) {
    wakeListeners.add(l);
    return () => {
      wakeListeners.delete(l);
    };
  },
  get: () => wake,
  getServer: () => WAKE_SERVER,
};

// Dev-only: ?simulateWake=30000 (or NEXT_PUBLIC_SIMULATE_WAKE_MS) makes /api/health "fail" for that long.
function simulatedWakeMs(): number {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return 0;
  const q = new URLSearchParams(window.location.search).get("simulateWake");
  return Number(q ?? process.env.NEXT_PUBLIC_SIMULATE_WAKE_MS ?? 0) || 0;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function fetchTimeout(url: string, init: RequestInit | undefined, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function probe(): Promise<boolean> {
  try {
    const res = await fetchTimeout(`${API_URL}/api/health`, { cache: "no-store" }, PROBE_TIMEOUT_MS);
    return res.ok;
  } catch {
    return false;
  }
}

let waking: Promise<boolean> | null = null;
/** Resolves true once the API answers, false if it never does within the deadline. */
function startWake(): Promise<boolean> {
  if (waking) return waking;
  const started = Date.now();
  const sim = simulatedWakeMs();
  setWake({ phase: "waking", since: started });
  waking = (async () => {
    let delay = 2000;
    while (Date.now() - started < WAKE_DEADLINE_MS) {
      const simulated = sim > 0 && Date.now() - started < sim;
      if (!simulated && (await probe())) {
        downUntil = 0;
        setDemo(false);
        setWake({ phase: "ready", reconnecting: false });
        return true;
      }
      await sleep(delay);
      delay = Math.min(delay + 500, 3000);
    }
    downUntil = Date.now() + COOLDOWN_MS;
    setDemo(true);
    setWake({ phase: "offline", reconnecting: false });
    return false;
  })().finally(() => {
    waking = null;
  });
  return waking;
}

export function ensureReady(): Promise<boolean> {
  if (FORCE_MOCK) return Promise.resolve(true);
  if (wake.phase === "ready") return Promise.resolve(true);
  return startWake();
}

/** Keep the API awake only while the tab is visible. Returns a cleanup function. */
export function startKeepAlive(): () => void {
  if (FORCE_MOCK || typeof document === "undefined") return () => {};
  let timer: ReturnType<typeof setInterval> | null = null;
  let inflight = false;

  const ping = async () => {
    if (inflight || waking) return;
    inflight = true;
    const slow = setTimeout(() => setWake({ reconnecting: true }), SLOW_PING_MS);
    const ok = await probe();
    clearTimeout(slow);
    if (ok) {
      if (wake.phase !== "ready") {
        downUntil = 0;
        setDemo(false);
      }
      setWake({ phase: "ready", reconnecting: false });
    } else {
      // Lost it (probably idle shutdown). Wake again quietly; the nav shows a small hint.
      setWake({ reconnecting: true });
      void startWake();
    }
    inflight = false;
  };
  const start = () => {
    if (timer) return;
    timer = setInterval(() => void ping(), KEEPALIVE_MS);
  };
  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };
  const onVis = () => {
    if (document.visibilityState === "visible") {
      if (wake.phase !== "waking") void ping();
      start();
    } else stop();
  };
  document.addEventListener("visibilitychange", onVis);
  if (document.visibilityState === "visible") start();
  return () => {
    document.removeEventListener("visibilitychange", onVis);
    stop();
  };
}

function detailOf(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "detail" in body) {
    const d = (body as { detail: unknown }).detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d) && d[0] && typeof d[0] === "object" && "msg" in d[0]) return String((d[0] as { msg: unknown }).msg);
  }
  return fallback;
}

function timeoutFor(path: string): number {
  if (path.startsWith("/api/voice") || path.startsWith("/api/manuals")) return 120000;
  if (path.startsWith("/api/chat")) return 45000;
  if (path.startsWith("/api/score")) return 60000;
  return 20000;
}

async function call<T>(path: string, init: RequestInit | undefined, fallback: () => T): Promise<T> {
  if (FORCE_MOCK) return fallback();
  // Everything waits for the API to be awake instead of failing.
  if (wake.phase === "offline") {
    // Gave up earlier: serve demo data, and re-check the API with one quick probe after each cooldown.
    if (Date.now() < downUntil) {
      setDemo(true);
      return fallback();
    }
    if (await probe()) {
      setDemo(false);
      setWake({ phase: "ready" });
    } else {
      downUntil = Date.now() + COOLDOWN_MS;
      setDemo(true);
      return fallback();
    }
  } else if (wake.phase === "waking") {
    if (!(await ensureReady())) {
      setDemo(true);
      return fallback();
    }
  }
  let res: Response;
  try {
    res = await fetchTimeout(`${API_URL}${path}`, init, timeoutFor(path));
  } catch {
    // The API may have gone idle; wake it once more and retry, else fall back to demo data.
    const ok = await startWake();
    if (!ok) {
      setDemo(true);
      return fallback();
    }
    try {
      res = await fetchTimeout(`${API_URL}${path}`, init, timeoutFor(path));
    } catch {
      downUntil = Date.now() + COOLDOWN_MS;
      setDemo(true);
      return fallback();
    }
  }
  setDemo(false);
  if (!res.ok) {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      /* not json */
    }
    throw new ApiError(detailOf(body, `Request failed (${res.status})`), res.status);
  }
  return (await res.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  health: () => call<Health>("/api/health", undefined, () => mock.health()),

  machines: () => call<MachinesResponse>("/api/machines", undefined, () => mock.machines()),

  machine: (id: number) =>
    call<{ machine: Machine; history: HistoryEvent[] }>(`/api/machines/${id}`, undefined, () => mock.machine(id)),

  score: (rows: SensorRow[], errors?: ErrorRow[]) =>
    call<{ machines: Machine[] }>(
      "/api/score",
      json("POST", errors && errors.length ? { rows, errors } : { rows }),
      () => mock.score(rows, errors),
    ),

  metrics: () => call<Metrics>("/api/metrics", undefined, () => mock.metrics()),

  chat: (message: string, machineId?: number) =>
    call<ChatAnswer>(
      "/api/chat",
      json("POST", machineId ? { message, machine_id: machineId } : { message }),
      () => mock.chat(message, machineId),
    ),

  voice: (audio: Blob, filename = "voice.webm", language?: "auto" | "en" | "ur") => {
    const fd = new FormData();
    fd.append("audio", audio, filename);
    if (language && language !== "auto") fd.append("language", language);
    return call<{ text: string; language: "ur" | "en" | "roman_ur" }>(
      "/api/voice",
      { method: "POST", body: fd },
      () => mock.voice(),
    );
  },

  workOrders: () => call<{ work_orders: WorkOrder[] }>("/api/work-orders", undefined, () => mock.workOrders()),

  createWorkOrder: (machineId: number, problem?: string) =>
    call<WorkOrder>(
      "/api/work-orders",
      json("POST", problem ? { machine_id: machineId, problem } : { machine_id: machineId }),
      () => mock.createWorkOrder(machineId, problem),
    ),

  setWorkOrderStatus: (id: string, status: "open" | "done") =>
    call<WorkOrder>(`/api/work-orders/${id}`, json("PATCH", { status }), () => mock.setWorkOrderStatus(id, status)),

  config: () => call<ConfigResponse>("/api/config", undefined, () => mock.config()),

  updateConfig: (patch: Partial<RuntimeConfig>) =>
    call<ConfigResponse>("/api/config", json("PUT", patch), () => mock.updateConfig(patch)),

  resetConfig: () => call<ConfigResponse>("/api/config/reset", json("POST", {}), () => mock.resetConfig()),

  testAlert: (params?: {
    channel?: "telegram" | "waha";
    chat_ids?: string[];
    telegram_bot_token?: string;
    waha_url?: string;
    waha_session?: string;
    waha_api_key?: string;
  }) =>
    call<{ ok: boolean; detail: string }>(
      "/api/config/test-alert",
      json("POST", params ?? {}),
      () => mock.testAlert(),
    ),

  wahaStatus: (wahaUrl?: string, wahaSession?: string) => {
    const q = new URLSearchParams();
    if (wahaUrl) q.set("waha_url", wahaUrl);
    if (wahaSession) q.set("waha_session", wahaSession);
    const qs = q.toString();
    return call<WahaStatus>(`/api/waha/status${qs ? `?${qs}` : ""}`, undefined, () => mock.wahaStatus());
  },

  wahaConnect: (params?: { waha_url?: string; waha_session?: string; waha_api_key?: string }) =>
    call<WahaStatus>("/api/waha/connect", json("POST", params ?? {}), () => mock.wahaStatus()),

  wahaDisconnect: (params?: { waha_url?: string; waha_session?: string; waha_api_key?: string }) =>
    call<WahaStatus>("/api/waha/disconnect", json("POST", params ?? {}), () => mock.wahaStatus()),

  manuals: () => call<ManualsResponse>("/api/manuals", undefined, () => mock.manuals()),

  uploadManual: (file: File) => {
    const fd = new FormData();
    fd.append("file", file, file.name);
    return call<{ added: { name: string; pages: number; chunks_added: number; total_chunks: number }; manuals: ManualInfo[]; total_chunks: number }>(
      "/api/manuals",
      { method: "POST", body: fd },
      () => ({
        added: { name: file.name, pages: 1, chunks_added: 0, total_chunks: 216 },
        ...mock.manuals(),
      }),
    );
  },

  deleteManual: (name: string) =>
    call<{ removed: string; manuals: ManualInfo[]; total_chunks: number }>(
      `/api/manuals/${encodeURIComponent(name)}`,
      { method: "DELETE" },
      () => ({ removed: name, ...mock.manuals() }),
    ),
};
