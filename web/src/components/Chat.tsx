"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  History,
  MessageCircle,
  Mic,
  Plus,
  RotateCcw,
  Search,
  Send,
  Square,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { Collapse } from "./Motion";
import { WakeStatus } from "./WakeStatus";
import { api } from "@/lib/api";
import { cn, fmtDate, machineLabel } from "@/lib/format";
import { useVigil } from "@/lib/store";
import type { ChatAnswer, WorkOrder } from "@/lib/types";
import Link from "next/link";

type Msg =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "assistant"; answer: ChatAnswer; machineId?: number; question: string }
  | { id: number; role: "error"; text: string; question?: string; machineId?: number };

type ChatThread = {
  id: string;
  title: string;
  machineId: number | "";
  updatedAt: string;
  msgs: Msg[];
};

const THREADS_KEY = "vigil_chat_threads";
const MAX_THREADS = 25;

function readThreads(): ChatThread[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(THREADS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeThreads(threads: ChatThread[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(THREADS_KEY, JSON.stringify(threads.slice(0, MAX_THREADS)));
  } catch {
    /* ignore storage quota errors */
  }
}

function newThreadId(): string {
  return `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

const EXAMPLES = [
  "motor bohat garam ho rahi hai aur awaaz aa rahi hai",
  "Bearing noise on pump, what should I check?",
  "موٹر سے بہت شور آ رہا ہے",
  "Pump seal is leaking at the stuffing box. What should I check?",
  "How do I verify motor rotation before starting the pump?",
];

const URDU_RE = /[؀-ۿ]/;
const LANG_LABEL = { en: "English", ur: "Urdu", roman_ur: "Roman Urdu" } as const;

type SpeechRecLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function AnswerCard({ msg, selectedMachineId }: { msg: Extract<Msg, { role: "assistant" }>; selectedMachineId?: number }) {
  const { addWorkOrder } = useVigil();
  const a = msg.answer;
  const rtl = a.language === "ur";
  const targetMachineId = msg.machineId ?? selectedMachineId;
  const [cite, setCite] = useState(0);
  const [citeOpen, setCiteOpen] = useState(false);
  const [wo, setWo] = useState<WorkOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function copyAnswer() {
    const parts = [a.answer];
    if (a.steps.length) parts.push(a.steps.map((s, i) => `${i + 1}. ${s}`).join("\n"));
    if (a.explanation) parts.push(`${rtl ? "وجہ" : "Why"}: ${a.explanation}`);
    if (a.citations.length) parts.push(`Sources: ${a.citations.map((c) => `${c.source} p. ${c.page}`).join(", ")}`);
    try {
      await navigator.clipboard.writeText(parts.join("\n\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  }

  async function create() {
    if (!targetMachineId) return;
    setBusy(true);
    setErr(null);
    try {
      const w = await api.createWorkOrder(targetMachineId, msg.question);
      addWorkOrder(w);
      setWo(w);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not create the work order");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-msg={msg.id} className="rise flex max-w-full flex-col gap-3 rounded-2xl bg-[#f6f6f3] p-4 text-[15px] break-words sm:max-w-[92%]">
      <div dir={rtl ? "rtl" : "ltr"} lang={rtl ? "ur" : undefined} className={cn("flex flex-col gap-3", rtl && "urdu text-right")}>
        <p className={cn("leading-relaxed", rtl && "!leading-[2.2]")}>{a.answer}</p>
        {a.steps.length > 0 && (
          <ol className={cn("flex list-decimal flex-col gap-1.5", rtl ? "pr-5" : "pl-5")}>
            {a.steps.map((s, i) => (
              <li key={i} className="ps-1">
                {s}
              </li>
            ))}
          </ol>
        )}
        {a.explanation && (
          <p className={cn("rounded-xl border border-dashed border-[#c9cac4] bg-white p-3 text-sm", rtl && "!leading-[2.2]")}>
            <span className="font-semibold">{rtl ? "وجہ: " : "Why: "}</span>
            {a.explanation}
          </p>
        )}
      </div>

      {a.citations.length > 0 && (
        <div>
          <div className="flex flex-wrap gap-2" aria-label="Sources">
            {a.citations.map((c, i) => (
              <button
                key={i}
                type="button"
                className="tap chip cursor-pointer bg-pill hover:border-[#9dbfef]"
                aria-expanded={citeOpen && cite === i}
                aria-controls={`cite-${msg.id}`}
                onClick={() => {
                  if (citeOpen && cite === i) setCiteOpen(false);
                  else {
                    setCite(i);
                    setCiteOpen(true);
                  }
                }}
                title={c.snippet}
              >
                Manual p. {c.page}
                <ChevronDown size={12} aria-hidden="true" className={cn("transition-transform duration-200", citeOpen && cite === i && "rotate-180")} />
              </button>
            ))}
          </div>
          <Collapse open={citeOpen}>
            <blockquote id={`cite-${msg.id}`} className="mt-2 rounded-xl border-l-2 border-ink bg-white px-3 py-2 text-sm">
              <span className="text-xs text-muted">
                {a.citations[cite].source}, page {a.citations[cite].page}
              </span>
              <br />
              {a.citations[cite].snippet}
            </blockquote>
          </Collapse>
        </div>
      )}

      {a.history_matches.length > 0 && (
        <div className="rounded-xl border border-line bg-surface p-3 text-sm">
          <p className="mb-1.5 font-semibold tracking-tight">Similar past events</p>
          <ul className="flex flex-col gap-1 text-muted">
            {a.history_matches.map((h, i) => (
              <li key={i}>
                <span className="font-mono text-ink">{h.detail}</span> · {h.kind} · <span className="font-mono">{fmtDate(h.datetime)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {a.suggested_work_order && !wo && (
          <button type="button" className="btn btn-primary btn-sm" onClick={create} disabled={busy || !targetMachineId}>
            <Wrench size={14} aria-hidden="true" />
            {busy ? "Creating..." : "Create work order"}
          </button>
        )}
        {a.suggested_work_order && !targetMachineId && !wo && <span className="text-xs text-muted">Pick a machine above to create one.</span>}
        <span className="chip ml-auto text-muted">
          {LANG_LABEL[a.language]} · answered by {a.provider}
        </span>
        <button
          type="button"
          onClick={copyAnswer}
          aria-label={copied ? "Answer copied" : "Copy answer"}
          title={copied ? "Copied" : "Copy answer"}
          className="btn btn-sm !h-8 !w-8 !px-0 text-muted hover:text-ink"
        >
          {copied ? <Check size={14} className="text-ok-ink" aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        </button>
        <span className="sr-only" role="status">
          {copied ? "Answer copied" : ""}
        </span>
      </div>
      {err && (
        <p role="alert" className="text-sm text-risk-ink">
          {err}
        </p>
      )}
      {wo && (
        <p role="status" className="flex flex-wrap items-center gap-1.5 text-sm">
          <CheckCircle2 size={16} className="text-ok-ink" aria-hidden="true" />
          <span className="font-mono">{wo.id}</span> created for {machineLabel(wo.machine_id)}, assigned to {wo.assigned_to}.
          <Link href="/work-orders" className="font-medium underline underline-offset-4">
            View work orders
          </Link>
        </p>
      )}
    </div>
  );
}

export function Chat({ initialMachine }: { initialMachine?: number }) {
  const { machines } = useVigil();
  const [machineId, setMachineId] = useState<number | "">(initialMachine ?? "");
  const [voiceLang, setVoiceLang] = useState<"en" | "ur">(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("vigil_voice_lang");
      if (saved === "en" || saved === "ur") return saved;
    }
    return "en";
  });
  const [input, setInput] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [threadId, setThreadId] = useState<string>(() => newThreadId());
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [rec, setRec] = useState<"idle" | "recording" | "transcribing">("idle");
  const [liveText, setLiveText] = useState("");
  const [micError, setMicError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const recogRef = useRef<SpeechRecLike | null>(null);
  const liveTextRef = useRef("");
  const stream = useRef<MediaStream | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);
  const meter = useRef<ReturnType<typeof setInterval> | null>(null);
  const cap = useRef<ReturnType<typeof setTimeout> | null>(null);
  const discard = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const chunks = useRef<Blob[]>([]);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const machineRef = useRef<number | "">(machineId);
  const voiceLangRef = useRef<"en" | "ur">(voiceLang);

  useEffect(() => {
    machineRef.current = machineId;
  }, [machineId]);

  useEffect(() => {
    voiceLangRef.current = voiceLang;
  }, [voiceLang]);

  // Load saved chat history on client mount (restore latest thread only when not opened for a specific ?machine=N).
  useEffect(() => {
    const saved = readThreads();
    setThreads(saved);
    if (!initialMachine && saved.length > 0 && saved[0].msgs.length > 0) {
      const latest = saved[0];
      setThreadId(latest.id);
      setMsgs(latest.msgs);
      if (latest.machineId !== "") setMachineId(latest.machineId);
      const maxId = latest.msgs.reduce((acc, m) => Math.max(acc, m.id), 0);
      nextId.current = maxId + 1;
    }
  }, [initialMachine]);

  // Persist current thread whenever messages or machine change (when there is at least 1 message).
  useEffect(() => {
    if (msgs.length === 0) return;
    const firstUser = msgs.find((m) => m.role === "user");
    const title = (firstUser && firstUser.role === "user" ? firstUser.text : "Maintenance chat").slice(0, 72);
    const updated: ChatThread = {
      id: threadId,
      title,
      machineId,
      updatedAt: new Date().toISOString(),
      msgs,
    };
    setThreads((prev) => {
      const next = [updated, ...prev.filter((t) => t.id !== threadId)].slice(0, MAX_THREADS);
      writeThreads(next);
      return next;
    });
  }, [msgs, machineId, threadId]);

  function startNewChat() {
    setThreadId(newThreadId());
    setMsgs([]);
    setHistoryOpen(false);
    nextId.current = 1;
  }

  useEffect(() => {
    if (!historyOpen) return;
    const t = setTimeout(() => {
      setHistoryQuery("");
      searchInputRef.current?.focus();
    }, 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHistoryOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
    };
  }, [historyOpen]);

  function loadThread(t: ChatThread) {
    setThreadId(t.id);
    setMsgs(t.msgs);
    setMachineId(t.machineId);
    nextId.current = t.msgs.reduce((acc, m) => Math.max(acc, m.id), 0) + 1;
    setHistoryOpen(false);
  }

  function deleteThread(id: string) {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      writeThreads(next);
      return next;
    });
    if (id === threadId) {
      setThreadId(newThreadId());
      setMsgs([]);
      nextId.current = 1;
    }
  }

  function clearHistory() {
    setThreads([]);
    writeThreads([]);
    setThreadId(newThreadId());
    setMsgs([]);
    setHistoryOpen(false);
    nextId.current = 1;
  }

  // Is the log scrolled to the end? Drives the bottom fade and the jump-to-latest button.
  const checkBottom = useCallback(() => {
    const el = logRef.current;
    if (!el) return;
    setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 24);
  }, []);

  useEffect(() => {
    const el = logRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => checkBottom());
    ro.observe(el);
    return () => ro.disconnect();
  }, [checkBottom]);

  useEffect(() => {
    const el = logRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(checkBottom);
    if (msgs.length === 0) return () => cancelAnimationFrame(raf); // don't scroll on first load
    // A long answer opens at its first line, so nobody has to scroll back up to read it.
    const last = msgs[msgs.length - 1];
    const node = !busy && last.role === "assistant" ? el.querySelector<HTMLElement>(`[data-msg="${last.id}"]`) : null;
    if (node && node.offsetHeight > el.clientHeight - 48) {
      el.scrollTo({ top: Math.max(0, node.offsetTop - 12), behavior: "smooth" });
    } else {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
    return () => cancelAnimationFrame(raf);
  }, [msgs, busy, checkBottom]);

  // The composer grows with the text (voice transcripts included), up to its max height.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    // Empty: keep one line, so a long placeholder never makes the box taller.
    if (!input) {
      el.style.height = "";
      return;
    }
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 160)}px`;
  }, [input]);

  async function ask(q: string, mid: number | undefined) {
    setBusy(true);
    try {
      const answer = await api.chat(q, mid);
      setMsgs((m) => [...m, { id: nextId.current++, role: "assistant", answer, machineId: mid, question: q }]);
    } catch (e) {
      setMsgs((m) => [
        ...m,
        { id: nextId.current++, role: "error", text: e instanceof Error ? e.message : "Something went wrong. Try again.", question: q, machineId: mid },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const mid = machineRef.current === "" ? undefined : machineRef.current;
    setInput("");
    setMsgs((m) => [...m, { id: nextId.current++, role: "user", text: q }]);
    await ask(q, mid);
  }

  function retry(m: Extract<Msg, { role: "error" }>) {
    if (busy || !m.question) return;
    setMsgs((all) => all.filter((x) => x.id !== m.id));
    void ask(m.question, m.machineId);
  }

  const stopAll = useCallback(() => {
    try {
      recogRef.current?.stop();
    } catch {
      /* already stopped */
    }
    recogRef.current = null;
    if (meter.current) clearInterval(meter.current);
    if (cap.current) clearTimeout(cap.current);
    meter.current = null;
    cap.current = null;
    void audioCtx.current?.close().catch(() => {});
    audioCtx.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setLevel(0);
  }, []);

  // Release the microphone if the page is left mid-recording.
  useEffect(() => {
    return () => {
      discard.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
      stopAll();
    };
  }, [stopAll]);

  async function toggleMic() {
    setMicError(null);
    if (rec === "recording") {
      recorder.current?.stop();
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicError("Voice input is not supported in this browser. Type your question instead.");
      return;
    }
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = st;
      const mr = new MediaRecorder(st);
      chunks.current = [];
      discard.current = false;
      liveTextRef.current = "";
      setLiveText("");

      // Live browser preview while MediaRecorder captures clean audio for Groq Whisper.
      const SR =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecLike; webkitSpeechRecognition?: new () => SpeechRecLike })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecLike }).webkitSpeechRecognition;
      if (SR) {
        try {
          const sr = new SR();
          sr.continuous = true;
          sr.interimResults = true;
          // Both live browser SpeechRecognition and backend Whisper use this single selected locale.
          sr.lang = voiceLangRef.current === "ur" ? "ur-PK" : "en-US";
          sr.onresult = (ev) => {
            let txt = "";
            for (let i = 0; i < ev.results.length; i++) {
              txt += ev.results[i][0].transcript + " ";
            }
            const clean = txt.trim();
            if (clean) {
              liveTextRef.current = clean;
              setLiveText(clean);
              setInput(clean);
            }
          };
          sr.onerror = () => {
            /* fallback silently to Whisper on stop */
          };
          sr.start();
          recogRef.current = sr;
        } catch {
          recogRef.current = null;
        }
      }

      mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      mr.onstop = async () => {
        stopAll();
        if (discard.current) {
          setLiveText("");
          setRec("idle");
          return;
        }
        setRec("transcribing");
        try {
          const blob = new Blob(chunks.current, { type: mr.mimeType || "audio/webm" });
          const ext = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
          const r = await api.voice(blob, `voice.${ext}`, voiceLangRef.current);
          if (r.text) setInput(r.text);
          else if (liveTextRef.current) setInput(liveTextRef.current);
          setLiveText("");
          setRec("idle");
          // Let the person review or edit, then press Enter.
          setTimeout(() => {
            const el = inputRef.current;
            el?.focus();
            el?.setSelectionRange(el.value.length, el.value.length);
          }, 0);
        } catch (e) {
          if (liveTextRef.current) {
            setInput(liveTextRef.current);
            setMicError("Server transcription failed, kept live browser transcript.");
          } else {
            setMicError(e instanceof Error ? e.message : "Could not transcribe that. Try again or type.");
          }
          setLiveText("");
          setRec("idle");
        }
      };
      recorder.current = mr;

      // Level meter and auto-stop after ~1.5 s of silence (hard cap 30 s).
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        const ctx = new AC();
        audioCtx.current = ctx;
        const an = ctx.createAnalyser();
        an.fftSize = 1024;
        ctx.createMediaStreamSource(st).connect(an);
        const buf = new Uint8Array(an.fftSize);
        const startedAt = Date.now();
        let lastVoice = 0;
        meter.current = setInterval(() => {
          an.getByteTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += ((v - 128) / 128) ** 2;
          const rms = Math.sqrt(sum / buf.length);
          setLevel(Math.min(1, rms * 8));
          const now = Date.now();
          if (rms > 0.02) lastVoice = now;
          if (lastVoice && now - lastVoice > 1500) {
            if (mr.state === "recording") mr.stop();
          }
          else if (!lastVoice && now - startedAt > 8000) {
            discard.current = true;
            setMicError("We did not hear anything. Try again, closer to the microphone.");
            if (mr.state === "recording") mr.stop();
          }
        }, 80);
      }
      cap.current = setTimeout(() => {
        if (mr.state === "recording") mr.stop();
      }, 30000);
      mr.start();
      setRec("recording");
    } catch {
      stopAll();
      setMicError("Microphone blocked. Allow microphone access in your browser, or type your question.");
      setRec("idle");
    }
  }

  const sorted = [...machines].sort((a, b) => a.machine_id - b.machine_id);

  return (
    <div className="card !rounded-[20px] flex h-[clamp(420px,calc(100dvh-262px),720px)] flex-col gap-3 p-4 sm:h-[clamp(430px,calc(100dvh-245px),740px)] sm:gap-4 sm:p-5">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2.5">
        <label htmlFor="machine-sel" className="text-sm font-medium">
          Machine
        </label>
        <select
          id="machine-sel"
          className="field !h-10 min-w-0 flex-1 text-sm sm:!w-auto sm:min-w-[200px] sm:flex-none"
          value={machineId}
          onChange={(e) => setMachineId(e.target.value === "" ? "" : Number(e.target.value))}
        >
          <option value="">No machine selected</option>
          {sorted.map((m) => (
            <option key={m.machine_id} value={m.machine_id}>
              {machineLabel(m.machine_id)}
              {m.status !== "green" ? (m.status === "red" ? " (Risk)" : " (Watch)") : ""}
            </option>
          ))}
          {typeof machineId === "number" && !sorted.some((m) => m.machine_id === machineId) && (
            <option value={machineId}>{machineLabel(machineId)}</option>
          )}
        </select>
        <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
          <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1" role="group" aria-label="Voice language">
            {(
              [
                ["en", "English"],
                ["ur", "اردو"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setVoiceLang(val);
                  try {
                    localStorage.setItem("vigil_voice_lang", val);
                  } catch {
                    /* ignore */
                  }
                }}
                aria-pressed={voiceLang === val}
                className={cn(
                  "tap cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                  voiceLang === val ? "bg-white text-ink shadow-[0_1px_2px_rgba(31,32,28,0.1)]" : "text-muted hover:text-ink",
                  val === "ur" && "urdu !leading-none py-1",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setHistoryOpen((o) => !o)}
            aria-expanded={historyOpen}
            className="btn btn-sm ml-auto sm:ml-0"
          >
            <History size={14} aria-hidden="true" />
            History
            {threads.length > 0 && <span className="hidden sm:inline">{`(${threads.length})`}</span>}
          </button>
          {msgs.length > 0 && (
            <button type="button" onClick={startNewChat} className="btn btn-sm !w-9 !px-0 sm:!w-auto sm:!px-3.5" title="New chat">
              <Plus size={14} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">New chat</span>
            </button>
          )}
        </div>
      </div>

      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20 sm:pt-28">
          <button
            type="button"
            aria-label="Close chat history"
            tabIndex={-1}
            onClick={() => setHistoryOpen(false)}
            className="backdrop-in fixed inset-0 bg-[rgba(31,32,28,0.28)]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Chat history"
            className="rise relative z-10 w-full max-w-[520px] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_20px_50px_-16px_rgba(31,32,28,0.24)]"
          >
            <div className="flex items-center gap-2.5 border-b border-line bg-surface px-4 py-3">
              <Search size={16} className="shrink-0 text-muted" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search chats..."
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-ink outline-none placeholder:text-[#8a8c85] focus:outline-none focus-visible:outline-none"
              />
              <button
                type="button"
                aria-label="Close chat history"
                onClick={() => setHistoryOpen(false)}
                className="tap-lg grid h-7 w-7 place-items-center rounded-lg text-muted transition-colors hover:bg-white hover:text-ink"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="max-h-[58vh] overflow-y-auto p-2">
              <button
                type="button"
                onClick={startNewChat}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition-colors hover:bg-surface"
              >
                <span className="grid h-6 w-6 place-items-center rounded-lg border border-line bg-surface text-ink">
                  <Plus size={14} aria-hidden="true" />
                </span>
                <span>New chat</span>
              </button>

              <div className="mt-1.5 flex items-center justify-between px-3 py-1.5">
                <span className="text-xs font-medium text-muted">Recent chats</span>
                {threads.length > 0 && (
                  <button
                    type="button"
                    onClick={clearHistory}
                    className="tap text-xs text-muted underline underline-offset-2 hover:text-risk-ink"
                  >
                    Clear all
                  </button>
                )}
              </div>

              {(() => {
                const q = historyQuery.trim().toLowerCase();
                const filtered = q
                  ? threads.filter(
                      (t) =>
                        t.title.toLowerCase().includes(q) ||
                        (t.machineId !== "" && machineLabel(t.machineId).toLowerCase().includes(q)),
                    )
                  : threads;

                if (filtered.length === 0) {
                  return (
                    <p className="px-3 py-6 text-center text-sm text-muted">
                      {threads.length === 0 ? "No conversations yet." : "No matching chats."}
                    </p>
                  );
                }

                return (
                  <ul className="flex flex-col gap-0.5">
                    {filtered.map((t) => {
                      const active = t.id === threadId && msgs.length > 0;
                      const isUrdu = URDU_RE.test(t.title);
                      return (
                        <li
                          key={t.id}
                          className={cn(
                            "group flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors",
                            active ? "bg-surface font-medium" : "hover:bg-surface",
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => loadThread(t)}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <MessageCircle size={15} className="shrink-0 text-muted" aria-hidden="true" />
                            <span dir="auto" className={cn("min-w-0 flex-1 truncate text-ink", isUrdu && "urdu !leading-[1.8]")}>
                              {t.title}
                            </span>
                            {t.machineId !== "" && (
                              <span className="chip shrink-0 bg-pill !px-2 !py-0 font-mono text-[11px]">{machineLabel(t.machineId)}</span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteThread(t.id)}
                            aria-label="Delete conversation"
                            className="tap shrink-0 rounded-lg p-1 text-muted opacity-70 transition-opacity hover:text-risk-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={logRef}
        onScroll={checkBottom}
        className={cn("relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pr-1.5", !atBottom && "log-fade")}
        role="log"
        aria-live="polite"
        aria-label="Conversation"
      >
        {msgs.length === 0 && (
          <div className="flex flex-1 flex-col items-start justify-center gap-3 py-2 sm:py-6">
            <p className="text-lg font-medium tracking-tight">Describe the problem in Urdu, Roman Urdu or English.</p>
            <p className="text-sm text-muted">You can type or use the microphone. Try one of these.</p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => send(ex)}
                  lang={/[؀-ۿ]/.test(ex) ? "ur" : undefined}
                  className={cn("chip h-auto min-h-9 cursor-pointer px-3.5 py-2 text-left text-[13px] hover:border-[#c9cac4]", /[؀-ۿ]/.test(ex) && "urdu")}
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m) =>
          m.role === "user" ? (
            <div
              key={m.id}
              data-msg={m.id}
              dir="auto"
              className={cn(
                "rise max-w-[85%] self-end whitespace-pre-wrap break-words rounded-2xl bg-ink px-4 py-2.5 text-[15px] text-white",
                /[؀-ۿ]/.test(m.text) && "urdu !leading-[2]",
              )}
            >
              {m.text}
            </div>
          ) : m.role === "assistant" ? (
            <AnswerCard key={m.id} msg={m} selectedMachineId={machineId === "" ? undefined : machineId} />
          ) : (
            <div
              key={m.id}
              data-msg={m.id}
              role="alert"
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-risk-ink"
            >
              <span className="min-w-0 flex-1">{m.text}</span>
              {m.question && m.id === msgs[msgs.length - 1].id && (
                <button
                  type="button"
                  onClick={() => retry(m)}
                  disabled={busy}
                  className="tap inline-flex items-center gap-1.5 font-medium underline underline-offset-4 disabled:opacity-50"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Try again
                </button>
              )}
            </div>
          ),
        )}
        {busy && (
          <div className="rise flex items-center gap-3 self-start" role="status">
            <span className="typing" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="text-sm text-muted">Checking the manual and repair history…</span>
          </div>
        )}
        <div ref={endRef} />
      </div>
      {!atBottom && msgs.length > 0 && (
        <button
          type="button"
          onClick={() => logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" })}
          aria-label="Jump to the latest message"
          title="Jump to latest"
          className="btn btn-sm rise absolute bottom-2 left-1/2 !h-9 !w-9 -translate-x-1/2 !rounded-full !px-0 shadow-[0_8px_20px_-10px_rgba(31,32,28,0.45)]"
        >
          <ArrowDown size={16} aria-hidden="true" />
        </button>
      )}
      </div>

      <WakeStatus className="self-start" />

      {rec !== "idle" && (
        <div role="status" className="flex flex-wrap items-center gap-3 text-sm text-muted">
          {rec === "recording" ? (
            <>
              <span className="flex h-5 items-center gap-[3px]" aria-hidden="true">
                {[0.5, 0.8, 1, 0.8, 0.5].map((w, i) => (
                  <i key={i} className="block w-[3px] rounded-full bg-risk transition-[height] duration-100" style={{ height: `${4 + Math.round(level * w * 16)}px` }} />
                ))}
              </span>
              <span>Listening… stops by itself when you pause</span>
            </>
          ) : (
            <>
              <span className="wake-dot" aria-hidden="true" />
              <span>Refining transcript…</span>
            </>
          )}
          {liveText && (
            <span
              dir="auto"
              className={cn("chip max-w-full truncate text-ink", URDU_RE.test(liveText) && "urdu !leading-[1.6]")}
            >
              {liveText}
            </span>
          )}
        </div>
      )}

      {micError && (
        <p role="alert" className="text-sm text-risk-ink">
          {micError}
        </p>
      )}

      <form
        className="flex shrink-0 items-end gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <label htmlFor="ask-input" className="sr-only">
          Ask Vigil
        </label>
        <textarea
          id="ask-input"
          ref={inputRef}
          rows={1}
          dir="auto"
          lang={URDU_RE.test(input) ? "ur" : undefined}
          enterKeyHint="send"
          className={cn("field composer min-w-0 flex-1", URDU_RE.test(input) && "urdu !leading-[1.8] text-[17px]")}
          placeholder={rec === "recording" ? "Listening…" : rec === "transcribing" ? "Transcribing…" : "Apna masla likhein ya bolein..."}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends, Shift+Enter starts a new line. Leave Enter alone while an IME is composing.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(input);
            }
          }}
          autoComplete="off"
        />
        <button
          type="button"
          onClick={toggleMic}
          disabled={rec === "transcribing" || busy}
          aria-pressed={rec === "recording"}
          aria-label={rec === "recording" ? "Stop recording" : "Record a voice question"}
          className={cn("btn !w-11 !px-0", rec === "recording" ? "!border-risk !bg-red-50 text-risk-ink" : "btn-primary")}
        >
          {rec === "recording" ? <Square size={16} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
        </button>
        <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="btn !w-11 !px-0">
          <Send size={16} aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
