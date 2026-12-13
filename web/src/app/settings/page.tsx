"use client";

import { useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Trash2,
  Users,
} from "lucide-react";
import { Reveal } from "@/components/Motion";
import { SectionTitle } from "@/components/ui";
import { WakeStatus } from "@/components/WakeStatus";
import { api } from "@/lib/api";
import { cn } from "@/lib/format";
import { useVigil } from "@/lib/store";
import type { RuntimeConfig } from "@/lib/types";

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
  const [defaultChatSet, setDefaultChatSet] = useState(false);
  const [wahaKeySet, setWahaKeySet] = useState(false);
  const [wahaStatus, setWahaStatus] = useState<{ configured: boolean; enabled: boolean; status: string }>({
    configured: false,
    enabled: false,
    status: "unconfigured",
  });
  const [newTech, setNewTech] = useState("");
  const [busy, setBusy] = useState(false);
  const [testingTg, setTestingTg] = useState(false);
  const [testingWa, setTestingWa] = useState(false);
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
        setDefaultChatSet(res.default_chat_id_set);
        setWahaKeySet(res.waha_api_key_set);
        setWahaStatus(res.waha_status);
      })
      .catch((e) => {
        if (!active) return;
        setNotice({ kind: "err", text: e instanceof Error ? e.message : "Could not load configuration." });
      });
    return () => {
      active = false;
    };
  }, []);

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
    try {
      const res = await api.testAlert({
        channel: "telegram",
        chat_id: cfg.telegram_chat_id.trim() || undefined,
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
    try {
      const res = await api.testAlert({
        channel: "waha",
        chat_id: cfg.waha_chat_id.trim() || undefined,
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

  function addTech() {
    if (!cfg) return;
    const name = newTech.trim();
    if (!name || cfg.roster.includes(name)) return;
    setCfg({ ...cfg, roster: [...cfg.roster, name] });
    setNewTech("");
  }

  function removeTech(name: string) {
    if (!cfg || cfg.roster.length <= 1) return;
    setCfg({ ...cfg, roster: cfg.roster.filter((t) => t !== name) });
  }

  const yellowPct = cfg ? Math.round(cfg.threshold_yellow * 100) : 30;
  const redPct = cfg ? Math.round(cfg.threshold_red * 100) : 60;

  return (
    <div className="pt-4">
      <SectionTitle sub="Tune risk cut-offs, operating sensor baselines, technician assignments, and Telegram / WhatsApp (WAHA) alerts without touching code.">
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
                  <div className="mb-2 flex justify-between text-xs font-mono text-muted">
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
                      className="w-full accent-[#1f201c]"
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
                      className="w-full accent-[#1f201c]"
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
                    className="w-full accent-[#1f201c]"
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
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Default voice language">
                    {(
                      [
                        ["auto", "Auto (EN / UR)"],
                        ["en", "English"],
                        ["ur", "اردو"],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setCfg({ ...cfg, default_voice_lang: val })}
                        aria-pressed={cfg.default_voice_lang === val}
                        className={cn(
                          "chip cursor-pointer text-xs",
                          cfg.default_voice_lang === val ? "!border-ink !bg-ink text-white" : "text-muted hover:text-ink",
                          val === "ur" && "urdu !leading-none py-1",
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
                        onClick={() => removeTech(tech)}
                        disabled={cfg.roster.length <= 1}
                        aria-label={`Remove ${tech}`}
                        className="rounded-full p-1 text-muted hover:text-risk-ink disabled:opacity-30"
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
                        addTech();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-sm" onClick={addTech} disabled={!newTech.trim()}>
                    <Plus size={14} aria-hidden="true" />
                    Add
                  </button>
                </div>
              </section>
            </Reveal>

            {/* Supervisor Telegram Alerts */}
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
                    {tgConfigured ? "Bot connected" : "Bot token not set"}
                  </span>
                </div>
                <p className="text-sm text-muted">
                  Send Telegram notifications whenever a machine newly enters Risk status.
                </p>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={cfg.telegram_enabled}
                    onChange={(e) => setCfg({ ...cfg, telegram_enabled: e.target.checked })}
                    className="h-4 w-4 accent-[#1f201c]"
                  />
                  Enable automatic Telegram alerts on red status
                </label>

                <div className="mt-auto">
                  <label htmlFor="tg-chat" className="mb-1 block text-xs text-muted">
                    Supervisor Telegram Chat ID {defaultChatSet ? "(leave blank to use server default)" : ""}
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="tg-chat"
                      type="text"
                      placeholder={defaultChatSet ? "Using server default chat ID" : "e.g. 8704014190"}
                      className="field !h-10 min-w-0 flex-1 font-mono text-sm"
                      value={cfg.telegram_chat_id}
                      onChange={(e) => setCfg({ ...cfg, telegram_chat_id: e.target.value })}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={sendTestTelegram}
                      disabled={testingTg || !tgConfigured}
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

          {/* WhatsApp Alerts via WAHA */}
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
                        : wahaStatus.configured
                          ? "border-amber-200 bg-amber-50 text-watch-ink"
                          : "bg-surface text-muted",
                    )}
                  >
                    {wahaStatus.configured ? `WAHA: ${wahaStatus.status}` : "WAHA not configured"}
                  </span>
                  <a
                    href="https://waha.devlike.pro/"
                    target="_blank"
                    rel="noreferrer"
                    className="chip hover:border-[#c9cac4]"
                  >
                    WAHA docs
                  </a>
                </div>
              </div>
              <p className="text-sm text-muted">
                Connect your self-hosted{" "}
                <a href="https://waha.devlike.pro/" target="_blank" rel="noreferrer" className="underline underline-offset-4">
                  WAHA (WhatsApp HTTP API)
                </a>{" "}
                instance to dispatch work-order alerts straight to a supervisor&apos;s WhatsApp or factory group.
              </p>

              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={cfg.waha_enabled}
                  onChange={(e) => setCfg({ ...cfg, waha_enabled: e.target.checked })}
                  className="h-4 w-4 accent-[#1f201c]"
                />
                Enable automatic WhatsApp alerts via WAHA on red status
              </label>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label htmlFor="waha-url" className="mb-1 block text-xs text-muted">
                    WAHA Server URL
                  </label>
                  <input
                    id="waha-url"
                    type="url"
                    placeholder="https://your-waha-host.example.com"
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
                    X-Api-Key {wahaKeySet ? "(saved)" : "(optional)"}
                  </label>
                  <input
                    id="waha-key"
                    type="password"
                    placeholder={wahaKeySet ? "Saved on server" : "WAHA_API_KEY"}
                    className="field !h-10 font-mono text-sm"
                    value={cfg.waha_api_key === "__KEEP__" ? "" : cfg.waha_api_key}
                    onChange={(e) => setCfg({ ...cfg, waha_api_key: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[240px] flex-1">
                  <label htmlFor="waha-chat" className="mb-1 block text-xs text-muted">
                    Recipient phone or WhatsApp Chat ID (e.g. 923001234567 or 923001234567@c.us)
                  </label>
                  <input
                    id="waha-chat"
                    type="text"
                    placeholder="923001234567"
                    className="field !h-10 font-mono text-sm"
                    value={cfg.waha_chat_id}
                    onChange={(e) => setCfg({ ...cfg, waha_chat_id: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={sendTestWhatsApp}
                  disabled={testingWa || !cfg.waha_url.trim() || !cfg.waha_chat_id.trim()}
                >
                  {testingWa ? "Sending..." : "Test WhatsApp"}
                </button>
              </div>

              {waNotice && (
                <p role="status" className={cn("text-sm", waNotice.kind === "ok" ? "text-ok-ink" : "text-risk-ink")}>
                  {waNotice.text}
                </p>
              )}

              <details className="rounded-xl border border-dashed border-[#c9cac4] bg-surface px-3.5 py-2.5 text-xs text-muted">
                <summary className="cursor-pointer font-medium text-ink">Quick WAHA setup (Docker)</summary>
                <pre className="mt-2 overflow-x-auto font-mono text-[12px] text-ink">
                  docker run -it --rm -p 3001:3000 -e WAHA_API_KEY=mysecret devlikeapro/waha
                </pre>
                <p className="mt-1.5">
                  Open <span className="font-mono">http://localhost:3001/dashboard</span>, start the{" "}
                  <span className="font-mono">default</span> session, scan the WhatsApp QR code, and paste your public WAHA
                  URL (e.g. via ngrok/Cloudflare Tunnel/VPS) above.
                </p>
              </details>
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
