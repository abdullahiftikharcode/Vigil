"""Agent core: answer(), make_work_order_steps(), transcribe()."""
from __future__ import annotations

import json
import re

from . import ingest, llm
from .lang import detect_language

LANG_NAME = {
    "en": "English",
    "ur": "Urdu in Urdu (Arabic) script, e.g. موٹر بند کریں",
    "roman_ur": "Roman Urdu (Urdu written in Latin letters, the way Pakistanis text, e.g. 'motor band karein')",
}
LOTO = {
    "en": "Safety first: switch off the machine, lock out and tag out the power (lockout/tagout) and wait for all rotation to stop before touching anything.",
    "ur": "پہلے حفاظت: مشین بند کریں، بجلی کا لاک آؤٹ/ٹیگ آؤٹ کریں اور کسی چیز کو ہاتھ لگانے سے پہلے گھومنے والے حصے مکمل رکنے کا انتظار کریں۔",
    "roman_ur": "Pehle hifazat: machine band karein, bijli ka lockout/tagout karein aur kisi cheez ko haath lagane se pehle ghoomne wale hisse mukammal rukne ka intezar karein.",
}
LOTO_RE = re.compile(r"lock.?out|tag.?out|isolat|power.{0,15}(off|down)|switch.{0,10}off|"
                     r"disconnect|de-?energi|لاک|بجلی|پاور|بند|bijli|band kar", re.I)
NOT_COVERED = {
    "en": "The manual does not cover this directly, so these are general safe steps, not manual citations.",
    "ur": "مینول میں یہ بات براہِ راست نہیں ملی، اس لیے یہ عمومی محفوظ اقدامات ہیں، مینول کے حوالے نہیں۔",
    "roman_ur": "Manual mein ye baat seedhi nahi mili, isliye ye aam mehfooz qadam hain, manual ke hawale nahi.",
}
FAULT_RE = re.compile(
    r"hot|heat|overheat|noise|noisy|vibrat|leak|smoke|burn|trip|stuck|seiz|fail|broken|"
    r"grind|squeal|knock|not (start|work|run)|stopp|"
    r"garam|awaaz|awaz|shor|kharab|band|nahi|jal|dhuan|hil|"
    r"شور|گرم|خراب|آواز|بند|دھواں|لرز|جل", re.I)
SYSTEM = (
    "You are Vigil, an AI maintenance engineer for factories in Pakistan. You help "
    "technicians fix motors, pumps and compressors. Be concrete, short and practical. "
    "Ground every technical claim ONLY in the numbered manual excerpts you are given. "
    "Never invent page numbers, torque values or part numbers. Always put safety first: "
    "lockout/tagout (switch off and isolate power) before any work on electrical or "
    "rotating equipment. Output valid JSON only.")


def _extract_json(text: str):
    text = (text or "").strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.I)
    try:
        return json.loads(text)
    except Exception:
        pass
    a, b = text.find("{"), text.rfind("}")
    if a != -1 and b > a:
        frag = text[a:b + 1]
        for cand in (frag, re.sub(r",\s*([}\]])", r"\1", frag)):
            try:
                return json.loads(cand)
            except Exception:
                continue
    return None


def _llm_json(prompt: str) -> tuple[dict, str]:
    """Call the LLM expecting a JSON object; one repair retry."""
    text, provider = llm.generate(prompt, SYSTEM, json_mode=True, max_tokens=2500)
    data = _extract_json(text)
    if not isinstance(data, dict):
        text, provider = llm.generate(
            prompt + "\n\nYour previous reply was not valid JSON. Reply with ONE valid "
            "JSON object only, no prose, no code fences.", SYSTEM, json_mode=True,
            max_tokens=2500, temperature=0)
        data = _extract_json(text)
    if not isinstance(data, dict):
        data = {"answer": (text or "").strip(), "_unparsed": True}
    return data, provider


def _fmt_chunks(chunks: list[dict]) -> str:
    return "\n\n".join(f"[{i}] (page {c['page']}) {c['text']}" for i, c in enumerate(chunks, 1))


def _as_str_list(v) -> list[str]:
    if isinstance(v, str):
        v = [v]
    if not isinstance(v, list):
        return []
    out = []
    for s in v:
        s = re.sub(r"^\s*(?:\d+[.)]|[-*•])\s*", "", str(s)).strip()
        if s:
            out.append(s)
    return out


def _as_int_list(v) -> list[int]:
    out = []
    for x in v if isinstance(v, list) else []:
        try:
            out.append(int(str(x).strip("[] ")))
        except Exception:
            pass
    return out


def _citations(ids: list[int], chunks: list[dict], fallback_top: int = 0) -> list[dict]:
    seen, cits = set(), []
    picked = [chunks[i - 1] for i in ids if 1 <= i <= len(chunks)]
    if not picked and fallback_top:
        picked = chunks[:fallback_top]
    for c in picked:
        key = (c["source"], c["page"], c["text"][:40])
        if key in seen:
            continue
        seen.add(key)
        cits.append({"source": c["source"], "page": int(c["page"]),
                     "snippet": c["text"][:240].strip()})
    return cits


def _english_query(message: str, machine: dict | None) -> str | None:
    try:
        text, _ = llm.generate(
            "Rewrite this factory-maintenance question as a short English search query "
            "(max 25 words) for a machine manual troubleshooting section. Output only the "
            f"query.\n\nQuestion: {message}", max_tokens=80, temperature=0)
        return text.strip().strip('"') or None
    except Exception:
        return None


def _history_matches(history: list[dict], idxs: list[int], message: str,
                     machine: dict | None) -> list[dict]:
    valid = [h for h in history if isinstance(h, dict)]
    picked = [valid[i - 1] for i in idxs if 1 <= i <= len(valid)]
    if not picked and valid:  # heuristic fallback
        comp = (machine or {}).get("likely_component")
        msg = message.lower()
        for h in valid:
            d = str(h.get("detail", "")).lower()
            comp_hit = comp and comp.lower() in d
            err = re.search(r"error\d+", d)
            err_hit = err and (err.group(0) in msg or
                               sum(1 for x in valid if err.group(0) in str(x.get("detail", "")).lower()) >= 2)
            if comp_hit or err_hit:
                picked.append(h)
    out = []
    for h in picked[:5]:
        out.append({"datetime": str(h.get("datetime", "")), "kind": h.get("kind", "error"),
                    "detail": str(h.get("detail", ""))})
    return out


def answer(message: str, machine: dict | None = None, history: list[dict] | None = None) -> dict:
    history = [h for h in (history or []) if isinstance(h, dict)]
    lang = detect_language(message)
    queries = [message]
    comp = (machine or {}).get("likely_component")
    if lang != "en":
        q = _english_query(message, machine)
        if q:
            queries.append(q)
    chunks = ingest.search(queries, k=5)

    mach_txt = "none"
    if machine:
        reasons = [r.get("text", "") for r in machine.get("reasons") or []]
        mach_txt = json.dumps({
            "machine_id": machine.get("machine_id"), "status": machine.get("status"),
            "failure_prob_next_24h": machine.get("failure_prob"),
            "likely_component": comp, "reasons": reasons,
            "sensors": machine.get("sensor_snapshot")}, ensure_ascii=False)
    hist_txt = "\n".join(f"[{i}] {h.get('datetime')} {h.get('kind')}: {h.get('detail')}"
                         for i, h in enumerate(history, 1)) or "none"

    prompt = f"""Technician question: {message}

Machine risk data (from our prediction model): {mach_txt}

Machine history events (numbered):
{hist_txt}

Manual excerpts (numbered):
{_fmt_chunks(chunks)}

Write the reply in {LANG_NAME[lang]}. Technical terms like motor, bearing, RPM may stay in English.
Return ONE JSON object with exactly these keys:
- "answer": 2-5 sentence direct reply in the technician's language, mentioning page numbers like (p. 12) for facts from the manual.
- "steps": array of 3-7 short, imperative repair/check steps in the same language. The FIRST step must be lockout/tagout: switch off and isolate power.
- "used_excerpts": array of the excerpt numbers you actually relied on (empty if the manual does not cover the question).
- "covered": true only if the excerpts really address the question; false otherwise (then give general safe steps and do not cite pages).
- "explanation": one or two sentences in the technician's language explaining why this machine is at risk, translated from the machine's reasons; null if no machine data.
- "history_events": array of numbers of history events relevant to the question or the likely failing component (same component replaced before, same error recurring); empty if none.
- "describes_fault": true if the technician describes a fault/symptom."""
    data, provider = _llm_json(prompt)

    answer_txt = str(data.get("answer") or "").strip() or LOTO[lang]
    steps = _as_str_list(data.get("steps"))
    covered = data.get("covered", True) is not False
    ids = _as_int_list(data.get("used_excerpts"))
    cits = _citations(ids, chunks, fallback_top=2 if (covered and not ids and not data.get("_unparsed")) else 0) if covered else []
    if not covered:
        answer_txt = answer_txt + " " + NOT_COVERED[lang]
    if not any(LOTO_RE.search(s) for s in steps[:2]):
        steps.insert(0, LOTO[lang])
    if not steps:
        steps = [LOTO[lang]]
    expl = data.get("explanation")
    expl = str(expl).strip() if expl and machine else None
    if machine and not expl and machine.get("reasons"):
        expl = "; ".join(r.get("text", "") for r in machine["reasons"])
    red = bool(machine and machine.get("status") == "red")
    fault = bool(data.get("describes_fault")) or bool(FAULT_RE.search(message))
    return {
        "answer": answer_txt,
        "language": lang,
        "steps": steps,
        "citations": cits,
        "history_matches": _history_matches(history, _as_int_list(data.get("history_events")),
                                            message, machine),
        "explanation": expl,
        "suggested_work_order": red or fault,
        "provider": provider,
    }


def make_work_order_steps(machine: dict, problem: str | None = None) -> dict:
    comp = machine.get("likely_component")
    reasons = [r.get("text", "") for r in machine.get("reasons") or []]
    query = " ".join(filter(None, [problem, " ".join(reasons),
                                   "troubleshooting cause remedy bearing overheating vibration noise inspection"]))
    chunks = ingest.search([query], k=5)
    prompt = f"""Create a maintenance work order checklist in English.
Machine {machine.get('machine_id')} status {machine.get('status')}, likely failing component: {comp}.
Reported problem: {problem or 'none given'}
Risk reasons: {json.dumps(reasons)}

Manual excerpts (numbered):
{_fmt_chunks(chunks)}

Return ONE JSON object with keys:
- "steps": array of 4-8 short imperative steps; the FIRST must be lockout/tagout (switch off and isolate power); base technical steps on the excerpts only.
- "used_excerpts": array of excerpt numbers relied on."""
    data, _ = _llm_json(prompt)
    steps = _as_str_list(data.get("steps"))
    if not any(LOTO_RE.search(s) for s in steps[:2]):
        steps.insert(0, LOTO["en"])
    cits = _citations(_as_int_list(data.get("used_excerpts")), chunks, fallback_top=2)
    return {"steps": steps, "citations": cits}


# Urdu hint for Whisper: sets the script and teaches it shop-floor words.
URDU_PROMPT = ("موٹر بہت گرم ہو رہی ہے، بیئرنگ سے آواز آ رہی ہے۔ "
               "پمپ کا پریشر کم ہے، وائبریشن زیادہ ہے۔ مشین نمبر سات۔")
_HINDI_OR_URDU = {"hindi", "urdu", "hi", "ur", "punjabi", "pa"}


def _whisper(client, filename, audio_bytes, **kw):
    return client.audio.transcriptions.create(
        file=(filename or "audio.webm", audio_bytes), response_format="verbose_json",
        temperature=0, **kw)


def transcribe(audio_bytes: bytes, filename: str = "audio.webm") -> dict:
    """Speech to text. Urdu speech always comes back in Urdu script, never Hindi.

    Pass 1 lets Whisper detect the language (so English stays English). If it hears
    Hindi/Urdu, or writes Devanagari, pass 2 re-transcribes with language='ur' and
    an Urdu prompt, using the full large-v3 model for accuracy.
    """
    client = llm.groq_client()
    first = _whisper(client, filename, audio_bytes, model=llm.WHISPER_MODEL)
    text = (getattr(first, "text", None) or "").strip()
    heard = (getattr(first, "language", None) or "").strip().lower()
    devanagari = any("\u0900" <= ch <= "\u097f" for ch in text)
    if heard in _HINDI_OR_URDU or devanagari:
        second = _whisper(client, filename, audio_bytes, model=llm.WHISPER_URDU_MODEL,
                          language="ur", prompt=URDU_PROMPT)
        text = (getattr(second, "text", None) or "").strip() or text
        return {"text": text, "language": "ur"}
    return {"text": text, "language": detect_language(text) if text else "en"}
