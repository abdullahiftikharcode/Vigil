"""Check the API against _shared/api-contract.md using FastAPI's TestClient.

Run from the repo root:  python api/check.py
Agent functions are faked so no LLM is called. Writes api/check.md, first line `pass` or `fail: <why>`.
"""

from __future__ import annotations

import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import pandas as pd  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

problems: list[str] = []


def bad(msg: str) -> None:
    problems.append(msg)


SENSORS = {"volt", "rotate", "pressure", "vibration"}
COMPS = {"comp1", "comp2", "comp3", "comp4"}


def validate_machine(r: dict) -> list[str]:
    p = []
    if not isinstance(r.get("machine_id"), int):
        p.append("machine_id not int")
    try:
        pd.Timestamp(r["as_of"])
    except Exception:
        p.append("as_of not ISO")
    fp = r.get("failure_prob")
    if not isinstance(fp, float) or not 0 <= fp <= 1:
        p.append("failure_prob invalid")
    if r.get("status") not in {"green", "yellow", "red"}:
        p.append("status invalid")
    comp = r.get("likely_component")
    if comp is not None and comp not in COMPS:
        p.append("likely_component invalid")
    if r.get("status") == "green" and comp is not None:
        p.append("likely_component must be null when green")
    cp = r.get("component_probs")
    if cp is not None and set(cp) != COMPS:
        p.append("component_probs keys")
    reasons = r.get("reasons")
    if not isinstance(reasons, list) or not 1 <= len(reasons) <= 3 or not all(
            isinstance(x, dict) and {"feature", "change_pct", "text"} <= set(x) and x["text"] for x in reasons):
        p.append("reasons invalid")
    if not isinstance(r.get("sensor_snapshot"), dict) or set(r["sensor_snapshot"]) != SENSORS:
        p.append("sensor_snapshot invalid")
    return p


def validate_wo(w: dict) -> list[str]:
    p = []
    keys = {"id", "created_at", "machine_id", "problem", "priority", "likely_component", "steps",
            "citations", "assigned_to", "status", "alert_sent"}
    if set(w) != keys:
        p.append(f"keys differ: {set(w) ^ keys}")
        return p
    if not (w["id"].startswith("WO-") and len(w["id"]) == 7):
        p.append("id format")
    if w["priority"] not in {"low", "medium", "high"} or w["status"] not in {"open", "done"}:
        p.append("priority/status")
    if not isinstance(w["steps"], list) or not isinstance(w["citations"], list) or not isinstance(w["alert_sent"], bool):
        p.append("steps/citations/alert_sent types")
    if not w["assigned_to"]:
        p.append("assigned_to empty")
    return p


def expect(cond: bool, msg: str) -> None:
    if not cond:
        bad(msg)


def main() -> None:
    from api import alerts, config as runtime_config, main as api_main, workorders

    # isolate side effects
    tmp = Path(tempfile.mkdtemp())
    workorders.STORE = tmp / "work_orders.json"
    workorders.reset()
    runtime_config.STORE = tmp / "config.json"
    runtime_config.reset()

    # fake agent module
    class FakeAgent:
        @staticmethod
        def answer(message, machine, history):
            return {"answer": "Check the bearing.", "language": "en", "steps": ["Stop machine", "Inspect bearing"],
                    "citations": [{"source": "manual.pdf", "page": 3, "snippet": "bearing"}],
                    "history_matches": history[:1], "explanation": "Vibration is up." if machine else None,
                    "suggested_work_order": bool(machine and machine["status"] == "red"), "provider": "gemini"}

        @staticmethod
        def make_work_order_steps(machine, problem):
            return {"steps": ["Isolate power", "Replace " + str(machine.get("likely_component"))],
                    "citations": [{"source": "manual.pdf", "page": 5, "snippet": "replace"}]}

        @staticmethod
        def transcribe(audio_bytes, filename):
            return {"text": "machine garam hai", "language": "roman_ur"}

    sent = []

    class FakeResp:
        status_code = 200

    def fake_post(url, json=None, timeout=None):
        sent.append((url, json, timeout))
        return FakeResp()

    sys.modules["agent"] = FakeAgent  # lazy `import agent` in handlers picks this up
    alerts.httpx.post = fake_post
    import os
    os.environ.pop("TELEGRAM_BOT_TOKEN", None)
    os.environ.pop("TELEGRAM_CHAT_ID", None)
    os.environ.pop("WAHA_URL", None)
    os.environ.pop("WAHA_CHAT_ID", None)
    os.environ.pop("WAHA_API_KEY", None)

    c = TestClient(api_main.app)

    # health
    r = c.get("/api/health").json()
    expect(r.get("ok") is True and r.get("llm") in {"gemini", "groq", "none"} and isinstance(r.get("model_ready"), bool),
           "health shape")

    # machines
    r = c.get("/api/machines")
    expect(r.status_code == 200, "machines status")
    d = r.json()
    expect(d["source"] in {"sample", "synthetic"} and isinstance(d["as_of"], str), "machines as_of/source")
    ms = d["machines"]
    expect(len(ms) >= 1, "no machines")
    for m in ms:
        for p in validate_machine(m):
            bad(f"machine {m.get('machine_id')}: {p}")
            break
    probs = [m["failure_prob"] for m in ms]
    expect(probs == sorted(probs, reverse=True), "machines not sorted by risk")
    statuses = {m["status"] for m in ms}
    expect(len(statuses) > 1, "all machines same status; demo data has no variety")

    # single machine
    mid = ms[0]["machine_id"]
    r = c.get(f"/api/machines/{mid}").json()
    for p in validate_machine(r["machine"]):
        bad(f"machine detail: {p}")
    h = r["history"]
    expect(all(set(e) == {"datetime", "kind", "detail"} and e["kind"] in {"error", "maint", "failure"} for e in h),
           "history event shape")
    expect([e["datetime"] for e in h] == sorted((e["datetime"] for e in h), reverse=True), "history not newest first")
    expect(c.get("/api/machines/99999").status_code == 404, "unknown machine should 404")

    # metrics
    r = c.get("/api/metrics")
    expect(r.status_code == 200 and isinstance(r.json(), dict), "metrics")

    # chat
    r = c.post("/api/chat", json={"message": "why is it hot?", "machine_id": mid})
    expect(r.status_code == 200 and {"answer", "language", "steps", "citations", "history_matches",
                                     "explanation", "suggested_work_order", "provider"} <= set(r.json()), "chat shape")
    expect(c.post("/api/chat", json={"message": "hello"}).status_code == 200, "chat without machine")

    # voice
    r = c.post("/api/voice", files={"audio": ("a.webm", b"123", "audio/webm")})
    expect(r.status_code == 200 and set(r.json()) == {"text", "language"}, "voice shape")

    # work orders: manual
    base = len(c.get("/api/work-orders").json()["work_orders"])
    r = c.post("/api/work-orders", json={"machine_id": mid, "problem": "Loud noise"})
    w = r.json()
    expect(r.status_code == 200, "create WO status")
    for p in validate_wo(w):
        bad(f"WO: {p}")
    expect(w.get("problem") == "Loud noise" and w.get("steps"), "WO problem/steps")
    expect(w.get("priority") == {"red": "high", "yellow": "medium", "green": "low"}[state_status(c, mid)], "WO priority")
    lst = c.get("/api/work-orders").json()["work_orders"]
    expect(len(lst) == base + 1 and lst[0]["id"] == w["id"], "WO list newest first")
    expect(c.post("/api/work-orders", json={"machine_id": 99999}).status_code == 404, "WO unknown machine")

    # score: single new row on an existing machine, spiking vibration -> newly red
    green = next((m for m in ms if m["status"] == "green"), None)
    if green is None:
        bad("no green machine to test the newly-red flow")
    else:
        gid = green["machine_id"]
        t = (pd.Timestamp(d["as_of"]) + pd.Timedelta(hours=1)).isoformat()
        snap = green["sensor_snapshot"]
        row = {"datetime": t, "machineID": gid, "volt": snap["volt"], "rotate": snap["rotate"],
               "pressure": snap["pressure"], "vibration": snap["vibration"] * 2.5}
        before = len(workorders.list_orders())
        os.environ["TELEGRAM_BOT_TOKEN"] = "TESTTOKEN"
        os.environ["TELEGRAM_CHAT_ID"] = "1"
        r = c.post("/api/score", json={"rows": [row]})
        expect(r.status_code == 200, f"score status {r.status_code}")
        out = r.json().get("machines", [])
        expect(len(out) == 1 and not validate_machine(out[0]), "score result shape")
        expect(out and out[0]["status"] == "red", f"spiked machine should be red, got {out and out[0]['status']}")
        orders = workorders.list_orders()
        expect(len(orders) == before + 1, "newly red machine did not create a work order")
        expect(bool(orders) and orders[0]["machine_id"] == gid and orders[0]["priority"] == "high"
               and orders[0]["alert_sent"] is True, "auto WO wrong or alert_sent false")
        expect(len(sent) == 1 and "TESTTOKEN" in sent[0][0] and str(orders[0]["id"]) in sent[0][1]["text"],
               "telegram message not sent / missing WO id")
        # merged into state
        expect(c.get(f"/api/machines/{gid}").json()["machine"]["status"] == "red", "score not merged into state")
        # second red score: same episode, no second alert
        row2 = dict(row, datetime=(pd.Timestamp(t) + pd.Timedelta(hours=1)).isoformat())
        c.post("/api/score", json={"rows": [row2]})
        expect(len(sent) == 1 and len(workorders.list_orders()) == before + 1, "re-alerted within the same red episode")
        # telegram failure must not break the request
        def boom(*a, **k):
            raise RuntimeError("down")
        alerts.httpx.post = boom
        row3 = dict(row, machineID=ms[-1]["machine_id"] if ms[-1]["machine_id"] != gid else ms[-2]["machine_id"])
        r = c.post("/api/score", json={"rows": [dict(row3, vibration=row3["vibration"] * 3)]})
        expect(r.status_code == 200, "score failed when telegram is down")
        alerts.httpx.post = fake_post

    # score: unseen machine, single row, with errors
    r = c.post("/api/score", json={"rows": [{"datetime": "2016-01-02T00:00:00", "machineID": 987654, "volt": 170,
                                              "rotate": 450, "pressure": 100, "vibration": 40}],
                                   "errors": [{"datetime": "2016-01-02T00:00:00", "machineID": 987654,
                                               "errorID": "error1"}]})
    expect(r.status_code == 200 and len(r.json()["machines"]) == 1 and r.json()["machines"][0]["machine_id"] == 987654,
           "unseen machine score")
    if r.status_code == 200:
        for p in validate_machine(r.json()["machines"][0]):
            bad(f"unseen machine: {p}")
    expect(c.get("/api/machines/987654").status_code == 200, "unseen machine not merged")
    expect(c.post("/api/score", json={"rows": []}).status_code == 422, "empty rows should be 422")

    # agent unavailable -> 503
    sys.modules["agent"] = None  # import raises ImportError
    expect(c.post("/api/chat", json={"message": "hi"}).status_code == 503, "chat should 503 without agent")
    sys.modules["agent"] = FakeAgent

    # config + work-order status update
    cfg = c.get("/api/config")
    expect(cfg.status_code == 200 and "threshold_red" in cfg.json().get("config", {}), "config get")
    upd = c.put("/api/config", json={"threshold_yellow": 0.25, "threshold_red": 0.55})
    expect(upd.status_code == 200 and upd.json()["config"]["threshold_red"] == 0.55 and len(upd.json().get("machines", [])) >= 1, "config put + rescore")
    rst = c.post("/api/config/reset")
    expect(rst.status_code == 200 and rst.json()["config"]["threshold_red"] == 0.6, "config reset")
    patched = c.patch(f"/api/work-orders/{w['id']}", json={"status": "done"})
    expect(patched.status_code == 200 and patched.json()["status"] == "done", "work order status patch")

    # CORS
    r = c.options("/api/machines", headers={"Origin": "https://foo.vercel.app", "Access-Control-Request-Method": "GET"})
    expect(r.headers.get("access-control-allow-origin") == "https://foo.vercel.app", "CORS for *.vercel.app")


def state_status(c, mid):
    return c.get(f"/api/machines/{mid}").json()["machine"]["status"]


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # report instead of a bare traceback
        import traceback
        traceback.print_exc()
        bad(f"crashed: {type(e).__name__}: {e}")
    verdict = "pass" if not problems else f"fail: {problems[0]}"
    body = "\n".join(f"- {p}" for p in problems) or "- all endpoints valid"
    (ROOT / "api" / "check.md").write_text(f"{verdict}\n\n{body}\n", encoding="utf-8")
    print(verdict)
    sys.exit(0 if not problems else 1)
