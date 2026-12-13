// Typed client for the Vigil API (_shared/api-contract.md).
// Mock mode: NEXT_PUBLIC_USE_MOCK=1 always uses demo data. Otherwise a network failure
// falls back to demo data and flips the "Demo data" chip on; the next call retries the API.
import { mock } from "./mock";
import type {
  ChatAnswer,
  ErrorRow,
  Health,
  HistoryEvent,
  Machine,
  MachinesResponse,
  Metrics,
  SensorRow,
  WorkOrder,
} from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
export const FORCE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "1";

const TIMEOUT_MS = 5000;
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

function detailOf(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "detail" in body) {
    const d = (body as { detail: unknown }).detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d) && d[0] && typeof d[0] === "object" && "msg" in d[0]) return String((d[0] as { msg: unknown }).msg);
  }
  return fallback;
}

async function call<T>(path: string, init: RequestInit | undefined, fallback: () => T): Promise<T> {
  if (FORCE_MOCK) return fallback();
  if (Date.now() < downUntil) {
    setDemo(true);
    return fallback();
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, signal: ctrl.signal });
  } catch {
    clearTimeout(timer);
    downUntil = Date.now() + COOLDOWN_MS;
    setDemo(true);
    return fallback();
  }
  clearTimeout(timer);
  setDemo(false);
  downUntil = 0;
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

  voice: (audio: Blob, filename = "voice.webm") => {
    const fd = new FormData();
    fd.append("audio", audio, filename);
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
};
