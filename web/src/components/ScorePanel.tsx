"use client";

import { useRef, useState } from "react";
import { FlaskConical, Plus, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { parseSensorCsv } from "@/lib/csv";
import { machineLabel } from "@/lib/format";
import { useVigil } from "@/lib/store";
import type { Machine } from "@/lib/types";
import { StatusBadge } from "./ui";

const HEADER = "datetime,machineID,volt,rotate,pressure,vibration";

const PRESETS: { id: string; label: string; csv: string }[] = [
  {
    id: "mild",
    label: "Mild",
    csv: `${HEADER}
2016-01-01 00:00:00,12,171.2,402.5,101.3,56.8
2016-01-01 00:00:00,13,168.4,451.0,99.1,39.6`,
  },
  {
    id: "spike",
    label: "Spike risk",
    csv: `${HEADER}
2016-01-02 03:00:00,77,250.0,250.0,170.0,100.0`,
  },
  {
    id: "unseen",
    label: "Unseen OK",
    csv: `${HEADER}
2016-01-02 04:00:00,999,170.0,450.0,100.0,40.0`,
  },
];

const EXAMPLE = PRESETS[0].csv;

function looksShortHistory(machines: Machine[]): boolean {
  return machines.some((m) =>
    m.reasons.some((r) => /baseline|single|short/i.test(r.text) || (r.change_pct != null && /baseline/i.test(r.text))),
  );
}

export function ScorePanel() {
  const { applyScored, refresh } = useVigil();
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [result, setResult] = useState<Machine[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [row, setRow] = useState({ machineID: "", volt: "", rotate: "", pressure: "", vibration: "" });
  const fileRef = useRef<HTMLInputElement>(null);

  function applyPreset(p: (typeof PRESETS)[number]) {
    setText(p.csv);
    setErrors([]);
    setResult(null);
    setActivePreset(p.id);
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const content = await f.text();
      setText(content);
      setErrors([]);
      setResult(null);
      setActivePreset(null);
    } catch {
      setErrors(["Could not read the selected CSV file."]);
    }
  }

  function addRow() {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const dt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:00:00`;
    const line = [dt, row.machineID, row.volt, row.rotate, row.pressure, row.vibration].join(",");
    const check = parseSensorCsv(line);
    if (check.errors.length) {
      setErrors(check.errors.map((e) => e.replace("Line 1: ", "")));
      return;
    }
    setText((t) => (t.trim() ? t.replace(/\s+$/, "") + "\n" + line : line));
    setErrors([]);
    setActivePreset(null);
    setRow({ machineID: "", volt: "", rotate: "", pressure: "", vibration: "" });
  }

  async function submit() {
    const parsed = parseSensorCsv(text);
    setErrors(parsed.errors);
    setResult(null);
    if (!parsed.errors.length && parsed.rows.length === 0) {
      setErrors(["Paste at least one row first, or pick a preset below."]);
      return;
    }
    if (parsed.errors.length) return;
    setBusy(true);
    try {
      const res = await api.score(parsed.rows);
      setResult(res.machines);
      applyScored(res.machines);
      void refresh();
    } catch (e) {
      setErrors([e instanceof Error ? e.message : "Scoring failed. Check the rows and try again."]);
    } finally {
      setBusy(false);
    }
  }

  const fields: Array<[keyof typeof row, string, string]> = [
    ["machineID", "Machine ID", "12"],
    ["volt", "Volt", "171.2"],
    ["rotate", "Rotate", "402.5"],
    ["pressure", "Pressure", "101.3"],
    ["vibration", "Vibration", "56.8"],
  ];

  const shortBasis = result && (result.length === 1 || looksShortHistory(result));

  return (
    <section aria-labelledby="score-title" className="card !rounded-[20px]">
      <div className="mb-1 flex items-center gap-2">
        <FlaskConical size={20} aria-hidden="true" />
        <h2 id="score-title" className="scroll-mt-28 text-xl font-semibold tracking-[-0.02em]">
          Test with new sensor rows
        </h2>
      </div>
      <p className="mb-4 max-w-2xl text-sm text-muted">
        Paste CSV rows or add one reading, and Vigil scores them right away. The machine grid updates with the result.
      </p>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <label htmlFor="csv" className="text-sm font-medium">
            CSV rows <span className="font-normal text-muted">(datetime, machineID, volt, rotate, pressure, vibration)</span>
          </label>
          <textarea
            id="csv"
            rows={6}
            spellCheck={false}
            className="field font-mono text-[13px]"
            placeholder={EXAMPLE}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setActivePreset(null);
            }}
            aria-describedby="csv-errors score-presets"
          />
          <div id="score-presets" className="flex flex-wrap gap-2" aria-label="Judge presets">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`tap chip cursor-pointer ${activePreset === p.id ? "border-ink bg-pill" : "bg-white hover:border-[#9dbfef]"}`}
                onClick={() => applyPreset(p)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary max-sm:w-full" onClick={submit} disabled={busy}>
              {busy ? "Scoring..." : "Score rows"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={14} aria-hidden="true" />
              Upload CSV
            </button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={onUpload} />
            <button
              type="button"
              className="btn"
              onClick={() => {
                setText("");
                setErrors([]);
                setResult(null);
                setActivePreset(null);
              }}
            >
              Clear
            </button>
          </div>
          <div id="csv-errors" aria-live="polite">
            {errors.length > 0 && (
              <ul className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-risk-ink">
                {errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-sm font-medium">Or add one row</p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {fields.map(([k, label, ph]) => (
              <div key={k}>
                <label htmlFor={`f-${k}`} className="mb-1 block text-xs text-muted">
                  {label}
                </label>
                <input
                  id={`f-${k}`}
                  inputMode="decimal"
                  className="field !h-10 font-mono text-sm"
                  placeholder={ph}
                  value={row[k]}
                  onChange={(e) => setRow({ ...row, [k]: e.target.value })}
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <button type="button" className="btn btn-sm" onClick={addRow}>
              <Plus size={14} aria-hidden="true" />
              Add row to the list
            </button>
            <span className="text-xs text-muted">Uses the current hour as the time.</span>
          </div>

          <div aria-live="polite">
            {result && (
              <div className="rise rounded-xl border border-line bg-surface p-3">
                <p className="mb-2 text-sm font-medium">
                  Scored {result.length} {result.length === 1 ? "machine" : "machines"}
                </p>
                <ul className="flex max-h-72 flex-col gap-3 overflow-y-auto">
                  {result.map((m) => (
                    <li key={m.machine_id} className="flex flex-col gap-1.5 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono">{machineLabel(m.machine_id)}</span>
                        <StatusBadge status={m.status} prob={m.failure_prob} size="sm" />
                        {m.status !== "green" && m.likely_component && (
                          <span className="chip bg-pill font-mono text-xs">{m.likely_component} likely</span>
                        )}
                      </div>
                      <ul className="flex flex-col gap-0.5 text-muted">
                        {m.reasons.slice(0, 3).map((r, i) => (
                          <li key={i} className="leading-snug">
                            {r.text}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
                {shortBasis && (
                  <p className="mt-3 text-xs text-muted">
                    Scored from the rows you pasted (baseline used when 24h history is short).
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
