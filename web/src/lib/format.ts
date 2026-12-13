import type { Language, Status } from "./types";

export const STATUS_INFO: Record<
  Status,
  { label: string; mark: string; word: string; cls: string }
> = {
  green: { label: "OK", mark: "●", word: "OK", cls: "st-ok" },
  yellow: { label: "Watch", mark: "▲", word: "Watch", cls: "st-watch" },
  red: { label: "Risk", mark: "■", word: "Risk", cls: "st-risk" },
};

export const pct = (p: number) => `${Math.round(p * 100)}%`;

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function fmtDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

const WORDS = [
  "No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen",
  "Eighteen", "Nineteen", "Twenty",
];
export const numberWord = (n: number) => (n >= 0 && n <= 20 ? WORDS[n] : String(n));

const URDU_RE = /[؀-ۿ]/;
const ROMAN_HINTS =
  /\b(hai|hain|ho|raha|rahi|rahe|bohat|bahut|aur|awaaz|awaz|garam|mashin|masla|kya|kaise|karein|karo|nahi|se|ki|ka|ko|mein|mai|ye|yeh|band|chalu|kharab|motor ki)\b/i;

export function guessLanguage(text: string): Language {
  if (URDU_RE.test(text)) return "ur";
  const hits = text.toLowerCase().match(new RegExp(ROMAN_HINTS.source, "gi"));
  return hits && hits.length >= 2 ? "roman_ur" : "en";
}

export const machineLabel = (id: number) => `M-${String(id).padStart(2, "0")}`;

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}
