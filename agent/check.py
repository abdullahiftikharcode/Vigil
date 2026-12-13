"""Agent check. Run from repo root: .venv\\Scripts\\python agent/check.py
Writes agent/check.md (first line 'pass' or 'fail: <why>')."""
from __future__ import annotations

import sys
import time
import traceback
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import pymupdf as fitz  # noqa: E402

import agent  # noqa: E402
from agent import ingest  # noqa: E402

MACHINE = {
    "machine_id": 4, "as_of": "2015-12-01T06:00:00", "failure_prob": 0.82, "status": "red",
    "likely_component": "comp2",
    "component_probs": {"comp1": 0.05, "comp2": 0.71, "comp3": 0.04, "comp4": 0.02},
    "reasons": [
        {"feature": "vibration", "change_pct": 40.0,
         "text": "Vibration up 40% compared with its 24-hour average"},
        {"feature": "error_count_48h", "change_pct": None,
         "text": "3 error4 events in the last 48 hours"}],
    "sensor_snapshot": {"volt": 171.2, "rotate": 402.5, "pressure": 101.3, "vibration": 52.8},
}
HISTORY = [
    {"datetime": "2015-11-20T08:00:00", "kind": "maint", "detail": "comp2 replaced"},
    {"datetime": "2015-11-28T14:00:00", "kind": "error", "detail": "error4"},
    {"datetime": "2015-11-30T02:00:00", "kind": "error", "detail": "error4"},
    {"datetime": "2015-10-02T09:00:00", "kind": "maint", "detail": "comp1 replaced"},
]
QUESTIONS = [
    ("The motor is overheating and the bearings are noisy. What should I check?", "en"),
    ("Why is there excessive vibration and how do I fix it?", "en"),
    ("motor bohat garam ho rahi hai aur awaaz aa rahi hai", "roman_ur"),
    ("bearing mein shor hai aur machine hil rahi hai, kya karun?", "roman_ur"),
    ("موٹر سے بہت شور آ رہا ہے", "ur"),
    ("مشین بہت گرم ہو رہی ہے اور بیئرنگ خراب لگتی ہے", "ur"),
]
KEYS = {"answer": str, "language": str, "steps": list, "citations": list,
        "history_matches": list, "explanation": (str, type(None)),
        "suggested_work_order": bool, "provider": str}


def validate(ans: dict, expect_lang: str, pdf_pages: dict) -> list[str]:
    errs = []
    if set(ans) != set(KEYS):
        errs.append(f"keys {sorted(ans)}")
    for k, t in KEYS.items():
        if k in ans and not isinstance(ans[k], t):
            errs.append(f"{k} wrong type {type(ans[k]).__name__}")
    if errs:
        return errs
    if ans["language"] != expect_lang:
        errs.append(f"language {ans['language']} != {expect_lang}")
    if ans["provider"] not in ("gemini", "groq"):
        errs.append("bad provider")
    if not ans["answer"].strip():
        errs.append("empty answer")
    if not ans["steps"] or not all(isinstance(s, str) and s.strip() for s in ans["steps"]):
        errs.append("bad steps")
    if not ans["suggested_work_order"]:
        errs.append("red machine but suggested_work_order false")
    if not ans["explanation"]:
        errs.append("missing explanation")
    for h in ans["history_matches"]:
        if not (isinstance(h, dict) and set(h) == {"datetime", "kind", "detail"}):
            errs.append(f"bad history item {h}")
    if not ans["citations"]:
        errs.append("no citations")
    for c in ans["citations"]:
        if not (isinstance(c, dict) and set(c) == {"source", "page", "snippet"}
                and isinstance(c["page"], int)):
            errs.append(f"bad citation {c}")
            continue
        page = pdf_pages.get(c["source"], [])
        if not (1 <= c["page"] <= len(page)) or ingest.norm(c["snippet"]) not in page[c["page"] - 1]:
            errs.append(f"snippet not on {c['source']} p.{c['page']}")
    return errs


def main() -> int:
    lines, problems = [], []
    t0 = time.time()
    pdf_pages = {}
    for p in sorted(ingest.MANUALS.glob("*.pdf")):
        with fitz.open(p) as d:
            pdf_pages[p.name] = [ingest.norm(pg.get_text()) for pg in d]
    if not pdf_pages:
        problems.append("no manual PDF in agent/manuals/")
    lines.append(f"manuals: {', '.join(f'{k} ({len(v)} pages)' for k, v in pdf_pages.items())}")
    providers = set()
    for q, lang in QUESTIONS:
        try:
            ans = agent.answer(q, MACHINE, HISTORY)
            errs = validate(ans, lang, pdf_pages)
            providers.add(ans.get("provider"))
        except Exception as e:
            ans, errs = None, [f"exception {type(e).__name__}: {e}"]
            traceback.print_exc()
        status = "ok" if not errs else "FAIL " + "; ".join(errs)
        lines += ["", f"### [{lang}] {q}", f"result: {status}"]
        if ans:
            lines += [f"provider: {ans['provider']}", f"answer: {ans['answer']}",
                      "steps:"] + [f"  {i}. {s}" for i, s in enumerate(ans["steps"], 1)]
            lines.append("citations: " + ", ".join(f"{c['source']} p.{c['page']}" for c in ans["citations"]))
            lines.append(f"history_matches: {ans['history_matches']}")
            lines.append(f"explanation: {ans['explanation']}")
            lines.append(f"suggested_work_order: {ans['suggested_work_order']}")
        problems += [f"[{lang}] {e}" for e in errs]
    try:
        wo = agent.make_work_order_steps(MACHINE, "high vibration")
        ok = bool(wo["steps"]) and isinstance(wo["citations"], list) and wo["citations"]
        lines += ["", "### make_work_order_steps", f"result: {'ok' if ok else 'FAIL'}"] + \
                 [f"  {i}. {s}" for i, s in enumerate(wo["steps"], 1)]
        lines.append("citations: " + ", ".join(f"p.{c['page']}" for c in wo["citations"]))
        if not ok:
            problems.append("make_work_order_steps empty")
    except Exception as e:
        problems.append(f"make_work_order_steps exception {type(e).__name__}: {e}")
    lines.insert(0, f"providers used: {sorted(p for p in providers if p)}; {time.time() - t0:.0f}s")
    head = "pass" if not problems else "fail: " + " | ".join(problems)[:600]
    (ROOT / "agent" / "check.md").write_text(head + "\n\n" + "\n".join(lines) + "\n", encoding="utf-8")
    print(head)
    return 0 if not problems else 1


if __name__ == "__main__":
    sys.exit(main())
