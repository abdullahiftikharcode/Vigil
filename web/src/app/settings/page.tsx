"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BellRing,
  BookOpen,
  CheckCircle2,
  FileText,
  Link2,
  LogOut,
  MessageSquare,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { Reveal } from "@/components/Motion";
import { SectionTitle } from "@/components/ui";
import { WakeStatus } from "@/components/WakeStatus";
import { api } from "@/lib/api";
import { cn } from "@/lib/format";
import { useVigil } from "@/lib/store";
import type { ManualInfo, RuntimeConfig, WahaStatus } from "@/lib/types";

const SENSORS: Array<{ key: keyof RuntimeConfig["baselines"]; label: string; unit: string }> = [
  { key: "volt", label: "Voltage", unit: "V" },
  { key: "rotate", label: "Rotation", unit: "RPM" },
  { key: "pressure", label: "Pressure", unit: "bar" },
  { key: "vibration", label: "Vibration", unit: "mm/s" },
];

export default function SettingsPage() {
  const { applyScored, refresh } = useVigil();
  const [cfg, setCfg] = useState<RuntimeConfig | null>(null);
  const [tgConfigured, setTgConfigured] = useState(false);
  const [wahaKeySet, setWahaKeySet] = useState(false);
  const [wahaStatus, setWahaStatus] = useState<WahaStatus>({
    configured: false,
    enabled: false,
    status: "unconfigured",
    qr: null,
    me: null,
  });

  const [newTech, setNewTech] = useState("");
  const [newTgChat, setNewTgChat] = useState("");
  const [newWaPhone, setNewWaPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [testingTg, setTestingTg] = useState(false);
  const [testingWa, setTestingWa] = useState(false);
  const [wahaBusy, setWahaBusy] = useState(false);
  const [manuals, setManuals] = useState<ManualInfo[]>([]);
  const [totalChunks, setTotalChunks] = useState(0);
  const [manualBusy, setManualBusy] = useState(false);
  const [manualNotice, setManualNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [tgNotice, setTgNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [waNotice, setWaNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .config()
      .then((res) => {
        if (!active) return;
        setCfg(res.config);
        setTgConfigured(res.telegram_configured);
        setWahaKeySet(res.waha_api_key_set);
        setWahaStatus(res.waha_status);
      })
      .catch((e) => {
        if (!active) return;
        setNotice({ kind: "err", text: e instanceof Error ? e.message : "Could not load configuration." });
      });
    void api
      .manuals()
      .then((res) => {
        if (!active) return;
        setManuals(res.manuals);
        setTotalChunks(res.total_chunks);
      })
      .catch(() => {
        /* non-fatal if manuals fail to load initially */
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshWaha = useCallback(async (url?: string, session?: string) => {
    try {
      const st = await api.wahaStatus(url, session);
      setWahaStatus(st);
    } catch {
      /* ignore transient poll failures */
    }
  }, []);

  // Poll WAHA status while pairing (STARTING / SCAN_QR_CODE) so QR refreshes & flips to WORKING automatically.
  useEffect(() => {
    if (!cfg || (wahaStatus.status !== "SCAN_QR_CODE" && wahaStatus.status !== "STARTING")) return;
    const id = setInterval(() => {
      void refreshWaha(cfg.waha_url.trim() || undefined, cfg.waha_session.trim() || undefined);
    }, 3000);
    return () => clearInterval(id);
  }, [cfg, wahaStatus.status, refreshWaha]);

  async function save() {
    if (!cfg || busy) return;
    if (cfg.threshold_yellow >= cfg.threshold_red) {
      setNotice({ kind: "err", text: "Watch threshold must be lower than the Risk threshold." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await api.updateConfig(cfg);
      setCfg(res.config);
      setTgConfigured(res.telegram_configured);
      setWahaKeySet(res.waha_api_key_set);
      setWahaStatus(res.waha_status);
      try {
        localStorage.setItem("vigil_voice_lang", res.config.default_voice_lang);
      } catch {
        /* ignore storage restrictions */
      }
      if (res.machines) applyScored(res.machines);
      void refresh();
      const reds = res.machines?.filter((m) => m.status === "red").length ?? 0;
      const yellows = res.machines?.filter((m) => m.status === "yellow").length ?? 0;
      const greens = res.machines?.filter((m) => m.status === "green").length ?? 0;
      setNotice({
        kind: "ok",
        text: `Settings saved and fleet re-scored (${reds} risk, ${yellows} watch, ${greens} OK).`,
      });
    } catch (e) {
      setNotice({ kind: "err", text: e instanceof Error ? e.message : "Could not save settings." });
    } finally {
      setBusy(false);
    }
  }

  async function resetAll() {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await api.resetConfig();
      setCfg(res.config);
      setTgConfigured(res.telegram_configured);
      setWahaKeySet(res.waha_api_key_set);
      setWahaStatus(res.waha_status);
      try {
        localStorage.setItem("vigil_voice_lang", res.config.default_voice_lang);
      } catch {
        /* ignore */
      }
      if (res.machines) applyScored(res.machines);
      void refresh();
      setNotice({ kind: "ok", text: "Restored default thresholds, baselines, and technician roster." });
    } catch (e) {
      setNotice({ kind: "err", text: e instanceof Error ? e.message : "Could not reset settings." });
    } finally {
      setBusy(false);
    }
  }

  async function sendTestTelegram() {
    if (!cfg || testingTg) return;
    setTestingTg(true);
    setTgNotice(null);
    const extra = newTgChat.trim();
    const chats = extra && !cfg.telegram_chat_ids.includes(extra) ? [...cfg.telegram_chat_ids, extra] : cfg.telegram_chat_ids;
    if (extra && !cfg.telegram_chat_ids.includes(extra)) {
      setCfg({ ...cfg, telegram_chat_ids: chats });
      setNewTgChat("");
      void api.updateConfig({ telegram_chat_ids: chats });
    }
    try {
      const res = await api.testAlert({
        channel: "telegram",
        chat_ids: chats,
        telegram_bot_token: cfg.telegram_bot_token.trim() || undefined,
      });
      setTgNotice({ kind: res.ok ? "ok" : "err", text: res.detail });
    } catch (e) {
      setTgNotice({ kind: "err", text: e instanceof Error ? e.message : "Test alert failed." });
    } finally {
      setTestingTg(false);
    }
  }

  async function sendTestWhatsApp() {
    if (!cfg || testingWa) return;
    setTestingWa(true);
    setWaNotice(null);
    const extra = newWaPhone.trim();
    const chats = extra && !cfg.waha_chat_ids.includes(extra) ? [...cfg.waha_chat_ids, extra] : cfg.waha_chat_ids;
    if (extra && !cfg.waha_chat_ids.includes(extra)) {
      setCfg({ ...cfg, waha_chat_ids: chats });
      setNewWaPhone("");
      void api.updateConfig({ waha_chat_ids: chats });
    }
    try {
      const res = await api.testAlert({
        channel: "waha",
        chat_ids: chats,
        waha_url: cfg.waha_url.trim() || undefined,
        waha_session: cfg.waha_session.trim() || undefined,
        waha_api_key: cfg.waha_api_key.trim() || undefined,
      });
      setWaNotice({ kind: res.ok ? "ok" : "err", text: res.detail });
    } catch (e) {
      setWaNotice({ kind: "err", text: e instanceof Error ? e.message : "WhatsApp test failed." });
    } finally {
      setTestingWa(false);
    }
  }

  async function connectWhatsApp() {
    if (!cfg || wahaBusy) return;
    setWahaBusy(true);
    setWaNotice(null);
    try {
      const st = await api.wahaConnect({
        waha_url: cfg.waha_url.trim() || undefined,
        waha_session: cfg.waha_session.trim() || undefined,
        waha_api_key: cfg.waha_api_key.trim() || undefined,
      });
      setWahaStatus(st);
      if (st.detail) setWaNotice({ kind: "err", text: st.detail });
    } catch (e) {
      setWaNotice({ kind: "err", text: e instanceof Error ? e.message : "Could not start WhatsApp session." });
    } finally {
      setWahaBusy(false);
    }
  }

  async function disconnectWhatsApp() {
    if (!cfg || wahaBusy) return;
    setWahaBusy(true);
    setWaNotice(null);
    try {
      const st = await api.wahaDisconnect({
        waha_url: cfg.waha_url.trim() || undefined,
        waha_session: cfg.waha_session.trim() || undefined,
        waha_api_key: cfg.waha_api_key.trim() || undefined,
      });
      setWahaStatus(st);
    } catch (e) {
      setWaNotice({ kind: "err", text: e instanceof Error ? e.message : "Could not disconnect WhatsApp session." });
    } finally {
      setWahaBusy(false);
    }
  }

  async function onPdfSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || manualBusy) return;
    setManualBusy(true);
    setManualNotice(null);
    try {
      const res = await api.uploadManual(file);
      setManuals(res.manuals);
      setTotalChunks(res.total_chunks);
      setManualNotice({
        kind: "ok",
        text: `Indexed ${res.added.chunks_added} chunks across ${res.added.pages} pages from ${res.added.name}.`,
      });
    } catch (err) {
      setManualNotice({ kind: "err", text: err instanceof Error ? err.message : "Could not index PDF manual." });
    } finally {
      setManualBusy(false);
    }
  }

  async function onDeleteManual(name: string) {
    if (manualBusy) return;
    setManualBusy(true);
    setManualNotice(null);
    try {
      const res = await api.deleteManual(name);
      setManuals(res.manuals);
      setTotalChunks(res.total_chunks);
      setManualNotice({ kind: "ok", text: `Removed ${name}.` });
    } catch (err) {
      setManualNotice({ kind: "err", text: err instanceof Error ? err.message : "Could not remove manual." });
    } finally {
      setManualBusy(false);
    }
  }

  function addItem(field: "roster" | "telegram_chat_ids" | "waha_chat_ids", value: string, clear: () => void) {
    if (!cfg) return;
    const item = value.trim();
    if (!item || cfg[field].includes(item)) return;
    const next = [...cfg[field], item];
    setCfg({ ...cfg, [field]: next });
    clear();
    if (field === "telegram_chat_ids" || field === "waha_chat_ids") {
      void api.updateConfig({ [field]: next }).then(() => {
        if (field === "waha_chat_ids") setWaNotice({ kind: "ok", text: `Saved WhatsApp recipient ${item}.` });
        else setTgNotice({ kind: "ok", text: `Saved Telegram chat ID ${item}.` });
      });
    }
  }

  function removeItem(field: "roster" | "telegram_chat_ids" | "waha_chat_ids", value: string, minLen = 0) {
    if (!cfg || cfg[field].length <= minLen) return;
    const next = cfg[field].filter((x) => x !== value);
    setCfg({ ...cfg, [field]: next });
    if (field === "telegram_chat_ids" || field === "waha_chat_ids") {
      void api.updateConfig({ [field]: next });
    }
  }

  const yellowPct = cfg ? Math.round(cfg.threshold_yellow * 100) : 30;
  const redPct = cfg ? Math.round(cfg.threshold_red * 100) : 60;

  return (
    <div className="pt-4">
      <SectionTitle sub="Tune risk cut-offs, sensor baselines, technician assignments, and multi-recipient Telegram & WhatsApp alerts.">
        System settings
      </SectionTitle>

      {!cfg ? (
        <div className="flex flex-col gap-4">
          <WakeStatus className="self-start" />
          <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
            <div className="skeleton h-64 rounded-2xl" />
            <div className="skeleton h-64 rounded-2xl" />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Risk Thresholds & Spike Sensitivity */}
            <Reveal>
              <section className="card flex h-full flex-col gap-4">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal size={18} aria-hidden="true" />
                  <h2 className="text-xl font-semibold tracking-[-0.02em]">Risk thresholds &amp; sensitivity</h2>
                </div>
                <p className="text-sm text-muted">
                  Adjust the 24-hour failure probability cut-offs. Saving immediately re-scores all machines on the dashboard.
                </p>

                <div className="rounded-xl border border-line bg-surface p-3">
                  <div className="mb-2 flex justify-between font-mono text-xs text-muted">
                    <span>0% OK</span>
                    <span>Watch ≥ {yellowPct}%</span>
                    <span>Risk ≥ {redPct}%</span>
                    <span>100%</span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full border border-line">
                    <div className="bg-emerald-400 transition-all duration-200" style={{ width: `${yellowPct}%` }} />
                    <div
                      className="bg-amber-400 transition-all duration-200"
                      style={{ width: `${Math.max(0, redPct - yellowPct)}%` }}
                    />
                    <div className="flex-1 bg-red-400 transition-all duration-200" />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="th-yellow" className="mb-1 flex items-center justify-between text-sm font-medium">
                      <span>Watch threshold</span>
                      <span className="font-mono text-xs text-watch-ink">{cfg.threshold_yellow.toFixed(2)}</span>
                    </label>
                    <input
                      id="th-yellow"
                      type="range"
                      min={0.05}
                      max={0.85}
                      step={0.05}
                      value={cfg.threshold_yellow}
                      onChange={(e) => {
                        const y = Number(e.target.value);
                        setCfg({
                          ...cfg,
                          threshold_yellow: y,
                          threshold_red: Math.max(cfg.threshold_red, Math.min(0.95, +(y + 0.05).toFixed(2))),
                        });
                      }}
                      className="h-8 w-full cursor-pointer accent-[#1f201c]"
                    />
                  </div>
                  <div>
                    <label htmlFor="th-red" className="mb-1 flex items-center justify-between text-sm font-medium">
                      <span>Risk threshold</span>
                      <span className="font-mono text-xs text-risk-ink">{cfg.threshold_red.toFixed(2)}</span>
                    </label>
                    <input
                      id="th-red"
                      type="range"
                      min={0.1}
                      max={0.95}
                      step={0.05}
                      value={cfg.threshold_red}
                      onChange={(e) => {
                        const r = Number(e.target.value);
                        setCfg({
                          ...cfg,
                          threshold_red: r,
                          threshold_yellow: Math.min(cfg.threshold_yellow, Math.max(0.05, +(r - 0.05).toFixed(2))),
                        });
                      }}
                      className="h-8 w-full cursor-pointer accent-[#1f201c]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="spike-pct" className="mb-1 flex items-center justify-between text-sm font-medium">
                    <span>Sudden spike alert trigger (% above 24h avg)</span>
                    <span className="font-mono text-xs">{cfg.spike_red_pct}%</span>
                  </label>
                  <input
                    id="spike-pct"
                    type="range"
                    min={20}
                    max={150}
                    step={5}
                    value={cfg.spike_red_pct}
                    onChange={(e) => setCfg({ ...cfg, spike_red_pct: Number(e.target.value) })}
                    className="h-8 w-full cursor-pointer accent-[#1f201c]"
                  />
                </div>
              </section>
            </Reveal>

            {/* Sensor Operating Baselines & Voice Default */}
            <Reveal delay={60}>
              <section className="card flex h-full flex-col gap-4">
                <h2 className="text-xl font-semibold tracking-[-0.02em]">Normal sensor baselines</h2>
                <p className="text-sm text-muted">
                  Expected healthy values used to explain single-row readings when no 24-hour history is available yet.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {SENSORS.map((s) => (
                    <div key={s.key}>
                      <label htmlFor={`base-${s.key}`} className="mb-1 block text-xs text-muted">
                        {s.label} ({s.unit})
                      </label>
                      <input
                        id={`base-${s.key}`}
                        type="number"
                        step="0.5"
                        min="1"
                        className="field !h-10 font-mono text-sm"
                        value={cfg.baselines[s.key]}
                        onChange={(e) =>
                          setCfg({
                            ...cfg,
                            baselines: { ...cfg.baselines, [s.key]: Number(e.target.value) || 0 },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-auto border-t border-line pt-4">
                  <div className="mb-2 text-sm font-medium">Default voice recognition language</div>
                  <div className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-surface p-1" role="group" aria-label="Default voice language">
                    {(
                      [
                        ["en", "English"],
                        ["ur", "اردو"],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setCfg({ ...cfg, default_voice_lang: val })}
                        aria-pressed={(cfg.default_voice_lang === "ur" ? "ur" : "en") === val}
                        className={cn(
                          "tap cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                          (cfg.default_voice_lang === "ur" ? "ur" : "en") === val
                            ? "bg-white text-ink shadow-[0_1px_2px_rgba(31,32,28,0.1)]"
                            : "text-muted hover:text-ink",
                          val === "ur" && "urdu !leading-none py-1.5",
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </Reveal>

            {/* Technician Roster */}
            <Reveal delay={120}>
              <section className="card flex h-full flex-col gap-4">
                <div className="flex items-center gap-2">
                  <Users size={18} aria-hidden="true" />
                  <h2 className="text-xl font-semibold tracking-[-0.02em]">Technician roster</h2>
                </div>
                <p className="text-sm text-muted">
                  Auto-generated and manual work orders rotate across these technicians.
                </p>
                <ul className="flex flex-wrap gap-2">
                  {cfg.roster.map((tech) => (
                    <li key={tech} className="chip bg-surface pr-1.5 text-sm">
                      <span>{tech}</span>
                      <button
                        type="button"
                        onClick={() => removeItem("roster", tech, 1)}
                        disabled={cfg.roster.length <= 1}
                        aria-label={`Remove ${tech}`}
                        className="tap-lg rounded-full p-1 text-muted hover:text-risk-ink disabled:opacity-30"
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. Bilal Ahmed (Boiler Line)"
                    className="field !h-10 min-w-0 flex-1 text-sm"
                    value={newTech}
                    onChange={(e) => setNewTech(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addItem("roster", newTech, () => setNewTech(""));
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => addItem("roster", newTech, () => setNewTech(""))}
                    disabled={!newTech.trim()}
                  >
                    <Plus size={14} aria-hidden="true" />
                    Add
                  </button>
                </div>
              </section>
            </Reveal>

            {/* Supervisor Telegram Alerts (multi-recipient + masked bot token) */}
            <Reveal delay={180}>
              <section className="card flex h-full flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BellRing size={18} aria-hidden="true" />
                    <h2 className="text-xl font-semibold tracking-[-0.02em]">Telegram alerts</h2>
                  </div>
                  <span
                    className={cn(
                      "chip",
                      tgConfigured ? "border-emerald-200 bg-emerald-50 text-ok-ink" : "bg-surface text-muted",
                    )}
                  >
                    {tgConfigured ? "Bot token saved" : "Bot token not set"}
                  </span>
                </div>
                <p className="text-sm text-muted">
                  Send Telegram alerts to one or more supervisor chat IDs when a machine turns Risk.
                </p>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={cfg.telegram_enabled}
                    onChange={(e) => setCfg({ ...cfg, telegram_enabled: e.target.checked })}
                    className="h-4 w-4 accent-[#1f201c]"
                  />
                  Enable automatic Telegram alerts
                </label>

                <div>
                  <label htmlFor="tg-token" className="mb-1 flex items-center justify-between text-xs text-muted">
                    <span>Telegram Bot Token {tgConfigured ? "(hidden for security)" : ""}</span>
                    {cfg.telegram_bot_token === "__KEEP__" && (
                      <button
                        type="button"
                        onClick={() => setCfg({ ...cfg, telegram_bot_token: "" })}
                        className="underline underline-offset-2 hover:text-ink"
                      >
                        Replace token
                      </button>
                    )}
                  </label>
                  <input
                    id="tg-token"
                    type="password"
                    autoComplete="new-password"
                    placeholder={tgConfigured ? "Saved on server (never revealed)" : "Paste @BotFather token to override"}
                    className="field !h-10 font-mono text-sm"
                    value={cfg.telegram_bot_token === "__KEEP__" ? "" : cfg.telegram_bot_token}
                    onChange={(e) => setCfg({ ...cfg, telegram_bot_token: e.target.value })}
                  />
                </div>

                <div>
                  <div className="mb-1.5 text-xs text-muted">Recipient Chat IDs ({cfg.telegram_chat_ids.length})</div>
                  {cfg.telegram_chat_ids.length > 0 && (
                    <ul className="mb-2 flex flex-wrap gap-2">
                      {cfg.telegram_chat_ids.map((cid) => (
                        <li key={cid} className="chip bg-surface pr-1.5 font-mono text-xs">
                          <span>{cid}</span>
                          <button
                            type="button"
                            onClick={() => removeItem("telegram_chat_ids", cid)}
                            aria-label={`Remove chat ID ${cid}`}
                            className="tap-lg rounded-full p-1 text-muted hover:text-risk-ink"
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder="Add chat ID (e.g. 8704014190)"
                      className="field !h-10 min-w-[160px] flex-1 font-mono text-sm"
                      value={newTgChat}
                      onChange={(e) => setNewTgChat(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addItem("telegram_chat_ids", newTgChat, () => setNewTgChat(""));
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => addItem("telegram_chat_ids", newTgChat, () => setNewTgChat(""))}
                      disabled={!newTgChat.trim()}
                    >
                      <Plus size={14} aria-hidden="true" />
                      Add
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={sendTestTelegram}
                      disabled={testingTg || (!tgConfigured && !cfg.telegram_bot_token.trim())}
                    >
                      {testingTg ? "Sending..." : "Test Telegram"}
                    </button>
                  </div>
                </div>
                {tgNotice && (
                  <p role="status" className={cn("text-sm", tgNotice.kind === "ok" ? "text-ok-ink" : "text-risk-ink")}>
                    {tgNotice.text}
                  </p>
                )}
              </section>
            </Reveal>
          </div>

          {/* WhatsApp Alerts via Backend WAHA Container (QR pairing + multi-recipient) */}
          <Reveal delay={220}>
            <section className="card flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare size={18} aria-hidden="true" />
                  <h2 className="text-xl font-semibold tracking-[-0.02em]">WhatsApp alerts (WAHA)</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "chip font-mono",
                      wahaStatus.status === "WORKING"
                        ? "border-emerald-200 bg-emerald-50 text-ok-ink"
                        : wahaStatus.status === "SCAN_QR_CODE" || wahaStatus.status === "STARTING"
                          ? "border-amber-200 bg-amber-50 text-watch-ink"
                          : "bg-surface text-muted",
                    )}
                  >
                    {wahaStatus.status === "WORKING"
                      ? `Connected${wahaStatus.me?.pushName ? ` · ${wahaStatus.me.pushName}` : ""}`
                      : wahaStatus.status === "SCAN_QR_CODE"
                        ? "Scan QR code"
                        : wahaStatus.configured
                          ? `Status: ${wahaStatus.status}`
                          : "Not connected"}
                  </span>
                  <div className="flex items-center gap-2">
                    {wahaStatus.status === "WORKING" ? (
                      <button type="button" className="btn btn-sm" onClick={disconnectWhatsApp} disabled={wahaBusy}>
                        <LogOut size={14} aria-hidden="true" />
                        Disconnect
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={connectWhatsApp}
                        disabled={wahaBusy}
                      >
                        <Link2 size={14} aria-hidden="true" />
                        {wahaBusy ? "Starting..." : wahaStatus.status === "SCAN_QR_CODE" ? "Refresh QR" : "Connect WhatsApp"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm !w-9 !px-0"
                      aria-label="Refresh WhatsApp status"
                      onClick={() => void refreshWaha(cfg.waha_url.trim() || undefined, cfg.waha_session.trim() || undefined)}
                    >
                      <RefreshCw size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-sm text-muted">
                Pair a WhatsApp account directly via QR code, then add one or more phone numbers or group IDs to receive
                automatic alerts.
              </p>

              {/* Live QR Code pairing card when WAHA is waiting for scan */}
              {wahaStatus.status === "SCAN_QR_CODE" && (
                <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-dashed border-[#c9cac4] bg-surface p-4">
                  {wahaStatus.qr ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={wahaStatus.qr}
                      alt="WhatsApp Link QR Code"
                      className="h-44 w-44 rounded-xl border border-line bg-white p-2"
                    />
                  ) : (
                    <div className="flex h-44 w-44 items-center justify-center rounded-xl border border-line bg-white text-muted">
                      <QrCode size={36} aria-hidden="true" />
                    </div>
                  )}
                  <div className="flex max-w-md flex-col gap-1.5 text-sm">
                    <p className="font-semibold text-ink">Scan with WhatsApp to link your account</p>
                    <ol className="list-decimal pl-5 text-muted">
                      <li>Open WhatsApp on your phone.</li>
                      <li>Go to Settings → Linked Devices → Link a Device.</li>
                      <li>Point your camera at this QR code (auto-updates every 3s).</li>
                    </ol>
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={cfg.waha_enabled}
                  onChange={(e) => setCfg({ ...cfg, waha_enabled: e.target.checked })}
                  className="h-4 w-4 accent-[#1f201c]"
                />
                Enable automatic WhatsApp alerts on red status
              </label>

              <div>
                <div className="mb-1.5 text-xs text-muted">
                  Recipient WhatsApp numbers / Chat IDs ({cfg.waha_chat_ids.length})
                </div>
                {cfg.waha_chat_ids.length > 0 && (
                  <ul className="mb-2 flex flex-wrap gap-2">
                    {cfg.waha_chat_ids.map((num) => (
                      <li key={num} className="chip bg-surface pr-1.5 font-mono text-xs">
                        <span>{num}</span>
                        <button
                          type="button"
                          onClick={() => removeItem("waha_chat_ids", num)}
                          aria-label={`Remove WhatsApp recipient ${num}`}
                          className="tap-lg rounded-full p-1 text-muted hover:text-risk-ink"
                        >
                          <Trash2 size={12} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap gap-2">
                  <input
                    id="waha-chat"
                    type="text"
                    placeholder="e.g. 923001234567 or group@g.us"
                    className="field !h-10 min-w-[210px] flex-1 font-mono text-sm"
                    value={newWaPhone}
                    onChange={(e) => setNewWaPhone(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addItem("waha_chat_ids", newWaPhone, () => setNewWaPhone(""));
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => addItem("waha_chat_ids", newWaPhone, () => setNewWaPhone(""))}
                    disabled={!newWaPhone.trim()}
                  >
                    <Plus size={14} aria-hidden="true" />
                    Add
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={sendTestWhatsApp}
                    disabled={testingWa || (cfg.waha_chat_ids.length === 0 && !newWaPhone.trim())}
                  >
                    {testingWa ? "Sending..." : "Test WhatsApp"}
                  </button>
                </div>
              </div>

              {waNotice && (
                <p role="status" className={cn("text-sm", waNotice.kind === "ok" ? "text-ok-ink" : "text-risk-ink")}>
                  {waNotice.text}
                </p>
              )}

              <details className="rounded-xl border border-dashed border-[#c9cac4] bg-surface px-3.5 py-2.5 text-xs text-muted">
                <summary className="cursor-pointer font-medium text-ink">Advanced WAHA server settings</summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="waha-url" className="mb-1 block text-xs text-muted">
                      WAHA Server URL
                    </label>
                    <input
                      id="waha-url"
                      type="url"
                      placeholder="https://abdullahiftikharcode--vigil-waha-waha.us-east.modal.run"
                      className="field !h-10 font-mono text-sm"
                      value={cfg.waha_url}
                      onChange={(e) => setCfg({ ...cfg, waha_url: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="waha-session" className="mb-1 block text-xs text-muted">
                      Session name
                    </label>
                    <input
                      id="waha-session"
                      type="text"
                      placeholder="default"
                      className="field !h-10 font-mono text-sm"
                      value={cfg.waha_session}
                      onChange={(e) => setCfg({ ...cfg, waha_session: e.target.value })}
                    />
                  </div>
                  <div>
                    <label htmlFor="waha-key" className="mb-1 block text-xs text-muted">
                      X-Api-Key {wahaKeySet ? "(hidden)" : "(optional)"}
                    </label>
                    <input
                      id="waha-key"
                      type="password"
                      autoComplete="new-password"
                      placeholder={wahaKeySet ? "Saved on server" : "WAHA_API_KEY"}
                      className="field !h-10 font-mono text-sm"
                      value={cfg.waha_api_key === "__KEEP__" ? "" : cfg.waha_api_key}
                      onChange={(e) => setCfg({ ...cfg, waha_api_key: e.target.value })}
                    />
                  </div>
                </div>
              </details>
            </section>
          </Reveal>

          {/* Machine Manuals (PDF RAG Knowledge Base) */}
          <Reveal delay={240}>
            <section className="card flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen size={18} aria-hidden="true" />
                  <h2 className="text-xl font-semibold tracking-[-0.02em]">Machine manuals (RAG knowledge base)</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip font-mono text-xs">{totalChunks} chunks indexed</span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => pdfInputRef.current?.click()}
                    disabled={manualBusy}
                  >
                    <Upload size={14} aria-hidden="true" />
                    {manualBusy ? "Indexing..." : "Upload PDF"}
                  </button>
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={onPdfSelected}
                  />
                </div>
              </div>
              <p className="text-sm text-muted">
                Upload machine manuals (.pdf, up to 20 MB). Vigil extracts text by page, generates multilingual embeddings,
                and cites exact page numbers in Ask Vigil and auto-generated work orders.
              </p>

              {manuals.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {manuals.map((m) => (
                    <li
                      key={m.name}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FileText size={16} className="shrink-0 text-muted" aria-hidden="true" />
                        <span className="truncate font-mono font-medium text-ink">{m.name}</span>
                        <span className={cn("chip shrink-0 whitespace-nowrap text-xs", m.builtin ? "bg-pill" : "bg-white")}>
                          {m.builtin ? "Built-in" : "Custom"}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-xs text-muted">
                        <span>{m.pages} pages</span>
                        <span>{m.chunks} chunks</span>
                        <span>{m.size_kb >= 1024 ? `${(m.size_kb / 1024).toFixed(1)} MB` : `${m.size_kb} KB`}</span>
                        {!m.builtin && (
                          <button
                            type="button"
                            onClick={() => void onDeleteManual(m.name)}
                            disabled={manualBusy}
                            aria-label={`Remove ${m.name}`}
                            className="tap-lg rounded-full p-1 text-muted hover:text-risk-ink disabled:opacity-40"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {manualNotice && (
                <p role="status" className={cn("text-sm", manualNotice.kind === "ok" ? "text-ok-ink" : "text-risk-ink")}>
                  {manualNotice.text}
                </p>
              )}
            </section>
          </Reveal>

          {/* Save / Reset bar */}
          <div className="card flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              {notice ? (
                <p
                  role="status"
                  className={cn(
                    "flex items-center gap-2 text-sm font-medium",
                    notice.kind === "ok" ? "text-ok-ink" : "text-risk-ink",
                  )}
                >
                  {notice.kind === "ok" && <CheckCircle2 size={16} aria-hidden="true" />}
                  {notice.text}
                </p>
              ) : (
                <p className="text-sm text-muted">Changes persist on the server and take effect across all pages immediately.</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={resetAll} disabled={busy}>
                <RotateCcw size={15} aria-hidden="true" />
                Reset defaults
              </button>
              <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>
                <Save size={15} aria-hidden="true" />
                {busy ? "Saving..." : "Save & re-score"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
