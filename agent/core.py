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
    "Cite only excerpt numbers you actually used in the answer or steps; leave "
    "used_excerpts empty and set covered=false when the excerpts do not address the "
    "question — never invent pages or paraphrase uncovered topics as if cited. "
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
    chunks = ingest.search(queries, k=8)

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
- "used_excerpts": array of excerpt numbers whose text you actually used in answer or steps (empty if none apply). Do not list unused excerpts.
- "covered": true only if those excerpts really address the question; false otherwise (then give general safe steps, empty used_excerpts, and do not cite pages).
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


def _has_devanagari(text: str) -> bool:
    return any("\u0900" <= ch <= "\u097f" for ch in text)


def _has_urdu_script(text: str) -> bool:
    return any("\u0600" <= ch <= "\u06ff" for ch in text)


def _to_urdu_script(text: str) -> str:
    """Convert any accidental Devanagari/Hindi Whisper output into clean Urdu script."""
    if not text or not _has_devanagari(text):
        return text
    try:
        out, _ = llm.generate(
            "Convert this spoken factory-maintenance sentence from Devanagari/Hindi script into "
            "natural Pakistani Urdu script (Perso-Arabic Nastaliq script). Keep English technical "
            "words (like motor, pump, bearing, vibration) natural or in Urdu script. Output ONLY "
            f"the Urdu sentence, nothing else.\n\nText: {text}",
            max_tokens=200,
            temperature=0,
        )
        cleaned = (out or "").strip()
        if cleaned and not _has_devanagari(cleaned):
            return cleaned
    except Exception:
        pass
    return text


def _whisper(client, filename, audio_bytes, **kw):
    return client.audio.transcriptions.create(
        file=(filename or "audio.webm", audio_bytes), response_format="verbose_json",
        temperature=0, **kw)


def _transcribe_urdu(client, filename: str, audio_bytes: bytes, fallback_text: str = "") -> str:
    second = _whisper(
        client,
        filename,
        audio_bytes,
        model=llm.WHISPER_URDU_MODEL,
        language="ur",
        prompt=URDU_PROMPT,
    )
    text = (getattr(second, "text", None) or "").strip() or fallback_text
    return _to_urdu_script(text)


def transcribe(audio_bytes: bytes, filename: str = "audio.webm", language: str | None = None) -> dict:
    """Speech to text locked strictly to English ('en') and Urdu ('ur').

    - If `language` is 'en' or 'ur', Whisper is pinned directly to that language.
    - Otherwise ('auto'), Pass 1 runs Whisper; anything not clearly English (including Hindi,
      Punjabi, Sindhi, Arabic, Persian, Devanagari, or Roman Urdu) is re-transcribed with
      language='ur' and converted out of Devanagari if any Hindi script remains.
    """
    client = llm.groq_client()
    hint = (language or "").strip().lower()
    if hint == "en":
        res = _whisper(client, filename, audio_bytes, model=llm.WHISPER_MODEL, language="en")
        text = (getattr(res, "text", None) or "").strip()
        return {"text": text, "language": "en"}
    if hint == "ur":
        text = _transcribe_urdu(client, filename, audio_bytes)
        return {"text": text, "language": "ur"}

    first = _whisper(client, filename, audio_bytes, model=llm.WHISPER_MODEL)
    text = (getattr(first, "text", None) or "").strip()
    heard = (getattr(first, "language", None) or "").strip().lower()
    is_english = heard in {"english", "en"} and not _has_devanagari(text) and not _has_urdu_script(text)
    if is_english and text and detect_language(text, use_llm=False) != "roman_ur":
        return {"text": text, "language": "en"}
    if not text and heard in {"english", "en"}:
        return {"text": "", "language": "en"}

    urdu_text = _transcribe_urdu(client, filename, audio_bytes, fallback_text=_to_urdu_script(text))
    return {"text": urdu_text, "language": "ur"}
