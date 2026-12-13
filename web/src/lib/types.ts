// Mirrors _shared/api-contract.md and _shared/prediction-contract.md.

export type Status = "green" | "yellow" | "red";
export type Language = "en" | "ur" | "roman_ur";
export type Component = "comp1" | "comp2" | "comp3" | "comp4";

export type Reason = { feature: string; change_pct: number | null; text: string };

export type Machine = {
  machine_id: number;
  as_of: string;
  failure_prob: number;
  status: Status;
  likely_component: string | null;
  component_probs: Record<string, number> | null;
  reasons: Reason[];
  sensor_snapshot: { volt: number; rotate: number; pressure: number; vibration: number };
};

export type HistoryEvent = {
  datetime: string;
  kind: "error" | "maint" | "failure";
  detail: string;
};

export type Citation = { source: string; page: number; snippet: string };

export type ChatAnswer = {
  answer: string;
  language: Language;
  steps: string[];
  citations: Citation[];
  history_matches: HistoryEvent[];
  explanation: string | null;
  suggested_work_order: boolean;
  provider: "gemini" | "groq";
};

export type WorkOrder = {
  id: string;
  created_at: string;
  machine_id: number;
  problem: string;
  priority: "low" | "medium" | "high";
  likely_component: string | null;
  steps: string[];
  citations: Citation[];
  assigned_to: string;
  status: "open" | "done";
  alert_sent: boolean;
};

export type Health = { ok: boolean; llm: "gemini" | "groq" | "none"; model_ready: boolean };

export type MachinesResponse = {
  as_of: string;
  source: "sample" | "synthetic";
  machines: Machine[];
};

export type SensorRow = {
  datetime: string;
  machineID: number;
  volt: number;
  rotate: number;
  pressure: number;
  vibration: number;
};

export type ErrorRow = { datetime: string; machineID: number; errorID: string };

export type Metrics =
  | { available: false }
  | {
      available?: true;
      label: string;
      split: string;
      threshold_red: number;
      threshold_yellow: number;
      precision: number;
      recall: number;
      f1: number;
      roc_auc: number;
      confusion_matrix: number[][];
      per_component: Record<string, { precision: number; recall: number; f1: number }>;
    };

export type MetricsReady = Exclude<Metrics, { available: false }>;

export type WahaStatus = {
  configured: boolean;
  enabled: boolean;
  status: string;
  session?: string;
  qr?: string | null;
  me?: { id?: string; pushName?: string } | null;
  detail?: string | null;
};

export type ManualInfo = {
  name: string;
  size_kb: number;
  pages: number;
  chunks: number;
  builtin: boolean;
};

export type ManualsResponse = {
  manuals: ManualInfo[];
  total_chunks: number;
};

export type RuntimeConfig = {
  threshold_yellow: number;
  threshold_red: number;
  spike_red_pct: number;
  baselines: {
    volt: number;
    rotate: number;
    pressure: number;
    vibration: number;
  };
  roster: string[];
  telegram_enabled: boolean;
  telegram_bot_token: string;
  telegram_chat_ids: string[];
  waha_enabled: boolean;
  waha_url: string;
  waha_session: string;
  waha_chat_ids: string[];
  waha_api_key: string;
  default_voice_lang: "auto" | "en" | "ur";
};

export type ConfigResponse = {
  config: RuntimeConfig;
  telegram_configured: boolean;
  default_chat_id_set: boolean;
  waha_api_key_set: boolean;
  waha_status: WahaStatus;
  machines?: Machine[];
};
