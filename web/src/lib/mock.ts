// Contract-shaped demo data. Used when NEXT_PUBLIC_USE_MOCK=1 or the API is unreachable.
import { guessLanguage } from "./format";
import type {
  ChatAnswer,
  Citation,
  ConfigResponse,
  ErrorRow,
  Health,
  HistoryEvent,
  Machine,
  MachinesResponse,
  ManualsResponse,
  Metrics,
  RuntimeConfig,
  SensorRow,
  Status,
  WahaStatus,
  WorkOrder,
} from "./types";

const AS_OF = "2015-12-31T23:00:00";
const THRESH_RED = 0.6;
const THRESH_YELLOW = 0.3;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

const SPECIAL: Record<number, { prob: number; comp: string; vib: number; errors: number; err: string }> = {
  4: { prob: 0.82, comp: "comp2", vib: 40, errors: 3, err: "error4" },
  11: { prob: 0.74, comp: "comp1", vib: 31, errors: 2, err: "error1" },
  19: { prob: 0.68, comp: "comp4", vib: 26, errors: 4, err: "error3" },
  2: { prob: 0.46, comp: "comp3", vib: 18, errors: 1, err: "error2" },
  7: { prob: 0.41, comp: "comp2", vib: 15, errors: 2, err: "error5" },
  15: { prob: 0.37, comp: "comp1", vib: 12, errors: 1, err: "error4" },
  22: { prob: 0.33, comp: "comp4", vib: 21, errors: 1, err: "error1" },
};

const statusOf = (p: number): Status => (p >= THRESH_RED ? "red" : p >= THRESH_YELLOW ? "yellow" : "green");

function buildMachine(id: number): Machine {
  const rnd = rng(id * 7919);
  const sp = SPECIAL[id];
  const baseVib = 38 + rnd() * 6;
  const prob = sp ? sp.prob : r2(0.01 + rnd() * 0.16);
  const status = statusOf(prob);
  const comp = sp?.comp ?? null;
  const probs: Record<string, number> = {};
  ["comp1", "comp2", "comp3", "comp4"].forEach((c) => {
    probs[c] = comp
      ? c === comp
        ? r2(prob * 0.87)
        : r2((prob * 0.13) * (0.4 + rnd() * 0.6))
      : r2(prob * (0.15 + rnd() * 0.2));
  });
  const reasons = sp
    ? [
        { feature: "vibration", change_pct: sp.vib, text: `Vibration up ${sp.vib}% compared with its 24-hour average` },
        { feature: "error_count_48h", change_pct: null, text: `${sp.errors} ${sp.err} events in the last 48 hours` },
        ...(id === 4
          ? [{ feature: "days_since_maint", change_pct: null, text: "comp2 last replaced 187 days ago" }]
          : []),
      ]
    : [{ feature: "all", change_pct: null, text: "All sensors are close to their 24-hour average" }];
  return {
    machine_id: id,
    as_of: AS_OF,
    failure_prob: prob,
    status,
    likely_component: comp,
    component_probs: probs,
    reasons,
    sensor_snapshot: {
      volt: r1(sp ? 171.2 - (id % 3) * 4 : 168 + rnd() * 8),
      rotate: r1(sp ? 402.5 - (id % 4) * 9 : 440 + rnd() * 30),
      pressure: r1(sp ? 101.3 : 98 + rnd() * 6),
      vibration: r1(sp ? baseVib * (1 + sp.vib / 100) : baseVib),
    },
  };
}

function initialMachines(): Machine[] {
  const list: Machine[] = [];
  for (let i = 1; i <= 100; i++) list.push(buildMachine(i));
  return list.sort((a, b) => b.failure_prob - a.failure_prob);
}

let machines: Machine[] = initialMachines();
const extraHistory: Record<number, HistoryEvent[]> = {};

function historyFor(id: number): HistoryEvent[] {
  const sp = SPECIAL[id];
  const rnd = rng(id * 31 + 5);
  const ev: HistoryEvent[] = [];
  const day = (d: number, h = 9) => {
    const t = new Date(Date.UTC(2015, 11, 31, 23) - d * 86400000);
    t.setUTCHours(h, 0, 0, 0);
    return t.toISOString().slice(0, 19);
  };
  if (sp) {
    for (let k = 0; k < sp.errors; k++) ev.push({ datetime: day(k * 0.6 + 0.2, 6 + k * 3), kind: "error", detail: sp.err });
    ev.push({ datetime: day(21), kind: "error", detail: sp.err });
    ev.push({ datetime: day(34), kind: "maint", detail: `${sp.comp} inspected` });
    ev.push({ datetime: day(58), kind: "failure", detail: `${sp.comp} failed` });
    ev.push({ datetime: day(58, 14), kind: "maint", detail: `${sp.comp} replaced` });
  } else if (rnd() > 0.5) {
    ev.push({ datetime: day(40 + Math.floor(rnd() * 30)), kind: "maint", detail: "comp3 replaced" });
  }
  return [...(extraHistory[id] ?? []), ...ev].sort((a, b) => b.datetime.localeCompare(a.datetime));
}

const MANUAL = "Pump and motor maintenance manual";
const CITES: Citation[] = [
  {
    source: MANUAL,
    page: 47,
    snippet:
      "Bearing noise with rising temperature: stop the machine, lock out, and check shaft alignment and coupling before re-greasing.",
  },
  {
    source: MANUAL,
    page: 52,
    snippet: "Replace the bearing if noise continues after greasing. Torque the housing bolts to the listed value.",
  },
];

let workOrders: WorkOrder[] = [
  {
    id: "WO-0001",
    created_at: "2015-12-31T07:40:00",
    machine_id: 11,
    problem: "Rising vibration and repeated error1 events",
    priority: "high",
    likely_component: "comp1",
    steps: ["Lock out the machine and let it cool", "Check coupling alignment", "Replace comp1 if the vibration stays high"],
    citations: [CITES[0]],
    assigned_to: "Imran Qureshi",
    status: "open",
    alert_sent: true,
  },
  {
    id: "WO-0002",
    created_at: "2015-12-30T15:10:00",
    machine_id: 7,
    problem: "Routine check after repeated error5 events",
    priority: "medium",
    likely_component: "comp2",
    steps: ["Inspect the bearing housing", "Grease the bearing", "Log the vibration reading"],
    citations: [CITES[1]],
    assigned_to: "Bilal Ahmed",
    status: "done",
    alert_sent: true,
  },
];

const ROSTER = ["Imran Qureshi", "Bilal Ahmed", "Sana Iqbal", "Tariq Mehmood"];

export const mock = {
  health(): Health {
    return { ok: true, llm: "none", model_ready: false };
  },

  machines(): MachinesResponse {
    return { as_of: AS_OF, source: "sample", machines };
  },

  machine(id: number): { machine: Machine; history: HistoryEvent[] } {
    const machine = machines.find((m) => m.machine_id === id) ?? buildMachine(id);
    return { machine, history: historyFor(id) };
  },

  score(rows: SensorRow[], errors?: ErrorRow[]): { machines: Machine[] } {
    const latest = new Map<number, SensorRow>();
    rows.forEach((r) => {
      const cur = latest.get(r.machineID);
      if (!cur || r.datetime >= cur.datetime) latest.set(r.machineID, r);
    });
    const out: Machine[] = [];
    latest.forEach((row, id) => {
      const base = machines.find((m) => m.machine_id === id) ?? buildMachine(id);
      const vibRise = Math.max(0, (row.vibration - 40) / 40);
      const voltDev = Math.abs(row.volt - 170) / 170;
      const slow = Math.max(0, (440 - row.rotate) / 440);
      const errCount = (errors ?? []).filter((e) => e.machineID === id).length;
      const prob = r2(Math.min(0.97, 0.04 + vibRise * 1.1 + voltDev * 1.2 + slow * 0.9 + errCount * 0.08));
      const status = statusOf(prob);
      const reasons = [];
      if (vibRise > 0.1)
        reasons.push({ feature: "vibration", change_pct: Math.round(vibRise * 100), text: `Vibration up ${Math.round(vibRise * 100)}% compared with its 24-hour average` });
      if (voltDev > 0.08)
        reasons.push({ feature: "volt", change_pct: Math.round(voltDev * 100), text: `Voltage ${Math.round(voltDev * 100)}% away from its normal level` });
      if (slow > 0.08)
        reasons.push({ feature: "rotate", change_pct: -Math.round(slow * 100), text: `Rotation speed down ${Math.round(slow * 100)}% compared with normal` });
      if (errCount) reasons.push({ feature: "error_count_48h", change_pct: null, text: `${errCount} error events in the last 48 hours` });
      if (!reasons.length) reasons.push({ feature: "all", change_pct: null, text: "All sensors are close to their 24-hour average" });
      const comp = status === "green" ? null : base.likely_component ?? "comp2";
      const m: Machine = {
        machine_id: id,
        as_of: row.datetime.replace(" ", "T"),
        failure_prob: prob,
        status,
        likely_component: comp,
        component_probs: {
          comp1: r2(prob * 0.1),
          comp2: r2(comp === "comp2" ? prob * 0.8 : prob * 0.1),
          comp3: r2(comp === "comp3" ? prob * 0.8 : prob * 0.05),
          comp4: r2(comp === "comp4" ? prob * 0.8 : prob * 0.05),
        },
        reasons: reasons.slice(0, 3),
        sensor_snapshot: { volt: row.volt, rotate: row.rotate, pressure: row.pressure, vibration: row.vibration },
      };
      out.push(m);
    });
    machines = [...machines.filter((m) => !latest.has(m.machine_id)), ...out].sort(
      (a, b) => b.failure_prob - a.failure_prob,
    );
    return { machines: out.sort((a, b) => b.failure_prob - a.failure_prob) };
  },

  metrics(): Metrics {
    return { available: false };
  },

  workOrders(): { work_orders: WorkOrder[] } {
    return { work_orders: [...workOrders] };
  },

  createWorkOrder(machineId: number, problem?: string): WorkOrder {
    const { machine } = mock.machine(machineId);
    const n = workOrders.length + 1;
    const wo: WorkOrder = {
      id: `WO-${String(n).padStart(4, "0")}`,
      created_at: new Date().toISOString().slice(0, 19),
      machine_id: machineId,
      problem: problem?.trim() || machine.reasons[0]?.text || "Inspection requested",
      priority: machine.status === "red" ? "high" : machine.status === "yellow" ? "medium" : "low",
      likely_component: machine.likely_component,
      steps: [
        "Lock out the machine and let it cool down",
        "Check bearing and coupling alignment",
        `Replace ${machine.likely_component ?? "the worn part"} if the noise continues`,
      ],
      citations: [CITES[0]],
      assigned_to: ROSTER[n % ROSTER.length],
      status: "open",
      alert_sent: machine.status !== "green",
    };
    workOrders = [wo, ...workOrders];
    return wo;
  },

  chat(message: string, machineId?: number): ChatAnswer {
    const lang = guessLanguage(message);
    const id = machineId ?? 4;
    const m = machines.find((x) => x.machine_id === id);
    const comp = m?.likely_component ?? "comp2";
    const hist = historyFor(id).filter((h) => h.kind !== "maint").slice(0, 2);
    const base = { citations: CITES, history_matches: hist, suggested_work_order: true, provider: "gemini" as const };
    if (lang === "ur") {
      return {
        ...base,
        language: "ur",
        answer: `مشین ${id} کی وائبریشن چوبیس گھنٹے کی اوسط سے چالیس فیصد بڑھ گئی ہے۔ یہ اقدامات کریں۔`,
        steps: [
          "مشین بند کریں اور لاک آؤٹ ٹیگ لگائیں۔",
          "بیئرنگ اور کپلنگ کی سیدھ چیک کریں۔",
          `گریس لگائیں؛ آواز رہے تو ${comp} تبدیل کریں۔`,
        ],
        explanation: "وائبریشن بڑھ گئی ہے اور پچھلے 48 گھنٹوں میں تین error4 واقعات ہوئے ہیں۔",
      };
    }
    if (lang === "roman_ur") {
      return {
        ...base,
        language: "roman_ur",
        answer: `Machine ${id} ki vibration 24 ghante ki average se 40% barh gayi hai. Yeh steps karein:`,
        steps: [
          "Machine band karein aur lockout tag lagayein.",
          "Bearing aur coupling ki alignment check karein.",
          `Greasing karein; awaaz rahe to ${comp} badlein.`,
        ],
        explanation: "Vibration barh gayi hai aur pichhle 48 ghanton mein 3 error4 events aaye hain.",
      };
    }
    return {
      ...base,
      language: "en",
      answer: `Machine ${id} shows vibration 40% above its 24-hour average, which fits a worn bearing or coupling misalignment. Check these in order:`,
      steps: [
        "Stop the machine and apply the lockout tag.",
        "Check bearing and coupling alignment.",
        `Grease the bearing; replace ${comp} if the noise continues.`,
      ],
      explanation: "Vibration is up 40% and there were 3 error4 events in the last 48 hours.",
    };
  },

  voice(): { text: string; language: "ur" | "en" | "roman_ur" } {
    return { text: "motor bohat garam ho rahi hai aur awaaz aa rahi hai", language: "roman_ur" };
  },

  setWorkOrderStatus(id: string, status: "open" | "done"): WorkOrder {
    const idx = workOrders.findIndex((w) => w.id === id);
    if (idx < 0) throw new Error(`Unknown work order ${id}`);
    const updated: WorkOrder = { ...workOrders[idx], status };
    workOrders = workOrders.map((w) => (w.id === id ? updated : w));
    return updated;
  },

  config(): ConfigResponse {
    return {
      config: { ...mockCfg, baselines: { ...mockCfg.baselines }, roster: [...mockCfg.roster] },
      telegram_configured: false,
      default_chat_id_set: false,
      waha_api_key_set: false,
      waha_status: { configured: false, enabled: false, status: "unconfigured" },
    };
  },

  updateConfig(patch: Partial<RuntimeConfig>): ConfigResponse {
    mockCfg = {
      ...mockCfg,
      ...patch,
      baselines: { ...mockCfg.baselines, ...(patch.baselines ?? {}) },
      roster: patch.roster ? [...patch.roster] : [...mockCfg.roster],
      telegram_chat_ids: patch.telegram_chat_ids ? [...patch.telegram_chat_ids] : [...mockCfg.telegram_chat_ids],
      waha_chat_ids: patch.waha_chat_ids ? [...patch.waha_chat_ids] : [...mockCfg.waha_chat_ids],
    };
    return { ...this.config(), machines };
  },

  resetConfig(): ConfigResponse {
    mockCfg = defaultMockCfg();
    return { ...this.config(), machines };
  },

  testAlert(): { ok: boolean; detail: string } {
    return { ok: false, detail: "Backend offline (demo mode)." };
  },

  wahaStatus(): WahaStatus {
    return { configured: false, enabled: false, status: "unconfigured", qr: null, me: null };
  },

  manuals(): ManualsResponse {
    return {
      manuals: [{ name: "Wilo-Vertical-Turbine-IOM.pdf", size_kb: 2450, pages: 55, chunks: 216, builtin: true }],
      total_chunks: 216,
    };
  },
};

function defaultMockCfg(): RuntimeConfig {
  return {
    threshold_yellow: 0.3,
    threshold_red: 0.6,
    spike_red_pct: 50,
    baselines: { volt: 170, rotate: 446, pressure: 100, vibration: 40 },
    roster: [...ROSTER],
    telegram_enabled: true,
    telegram_bot_token: "",
    telegram_chat_ids: [],
    waha_enabled: false,
    waha_url: "",
    waha_session: "default",
    waha_chat_ids: [],
    waha_api_key: "",
    default_voice_lang: "auto",
  };
}
let mockCfg: RuntimeConfig = defaultMockCfg();
