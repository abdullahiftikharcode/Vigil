"""Vigil API. Contract: _shared/api-contract.md. Run: uvicorn api.main:app --reload"""

from __future__ import annotations

import json
import logging
import os
from typing import Optional

import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from . import alerts, config as runtime_config, workorders
from .state import ROOT, State

load_dotenv(ROOT / ".env")
log = logging.getLogger("vigil.api")

app = FastAPI(title="Vigil API")
origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_origin_regex=r"https://.*\.vercel\.app",
                   allow_methods=["*"], allow_headers=["*"])

state = State()
# Machines already red at startup are the baseline: no alert until a machine newly turns red.
red_active: set[int] = {m["machine_id"] for m in state.machines() if m["status"] == "red"}


class Row(BaseModel):
    datetime: str
    machineID: int
    volt: float
    rotate: float
    pressure: float
    vibration: float


class ErrRow(BaseModel):
    datetime: str
    machineID: int
    errorID: str


class ScoreBody(BaseModel):
    rows: list[Row]
    errors: Optional[list[ErrRow]] = None


class ChatBody(BaseModel):
    message: str
    machine_id: Optional[int] = None


class WOBody(BaseModel):
    machine_id: int
    problem: Optional[str] = None


class WOStatusBody(BaseModel):
    status: str


class ConfigPatchBody(BaseModel):
    threshold_yellow: Optional[float] = None
    threshold_red: Optional[float] = None
    spike_red_pct: Optional[float] = None
    baselines: Optional[dict[str, float]] = None
    roster: Optional[list[str]] = None
    telegram_enabled: Optional[bool] = None
    telegram_bot_token: Optional[str] = None
    telegram_chat_ids: Optional[list[str]] = None
    telegram_chat_id: Optional[str] = None
    waha_enabled: Optional[bool] = None
    waha_url: Optional[str] = None
    waha_session: Optional[str] = None
    waha_chat_ids: Optional[list[str]] = None
    waha_chat_id: Optional[str] = None
    waha_api_key: Optional[str] = None
    default_voice_lang: Optional[str] = None


class TestAlertBody(BaseModel):
    channel: str = "telegram"
    chat_ids: Optional[list[str]] = None
    chat_id: Optional[str] = None
    telegram_bot_token: Optional[str] = None
    waha_url: Optional[str] = None
    waha_session: Optional[str] = None
    waha_api_key: Optional[str] = None


class WahaActionBody(BaseModel):
    waha_url: Optional[str] = None
    waha_session: Optional[str] = None
    waha_api_key: Optional[str] = None


def _agent():
    try:
        import agent
        return agent
    except Exception as e:
        raise HTTPException(503, f"Agent module unavailable: {type(e).__name__}: {e}")


def _machine_or_404(machine_id: int) -> dict:
    m = state.scores.get(machine_id)
    if m is None:
        raise HTTPException(404, f"Unknown machine {machine_id}")
    return m


def build_work_order(machine: dict, problem: str | None) -> dict:
    steps, citations = [], []
    try:
        out = _agent().make_work_order_steps(machine, problem)
        steps, citations = out.get("steps", []), out.get("citations", [])
    except HTTPException:
        log.warning("agent unavailable; work order created without steps")
    except Exception as e:
        log.warning("make_work_order_steps failed: %s", type(e).__name__)
    return workorders.create(machine, problem, steps, citations)


def handle_new_scores(results: list[dict]) -> None:
    """Auto work order + alert once per red episode."""
    for m in results:
        mid = m["machine_id"]
        if m["status"] != "red":
            red_active.discard(mid)
        elif mid not in red_active:
            red_active.add(mid)
            wo = build_work_order(m, None)
            workorders.mark_alert(wo, alerts.send_alert(m, wo["id"]))


@app.get("/api/health")
def health():
    gemini = bool(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY"))
    groq = bool(os.getenv("GROQ_API_KEY"))
    art = ROOT / "ml" / "artifacts"
    ready = art.exists() and (art / "thresholds.json").exists() and any(
        f.suffix in {".joblib", ".pkl", ".json", ".txt", ".ubj", ".pt"} and f.name != "metrics.json" and f.name != "thresholds.json"
        for f in art.iterdir())
    return {"ok": True, "llm": "gemini" if gemini else "groq" if groq else "none", "model_ready": bool(ready)}


@app.get("/api/machines")
def machines():
    return {"as_of": state.as_of, "source": state.source, "machines": state.machines()}


@app.get("/api/machines/{machine_id}")
def machine(machine_id: int):
    return {"machine": _machine_or_404(machine_id), "history": state.history(machine_id)}


@app.post("/api/score")
def score(body: ScoreBody):
    if not body.rows:
        raise HTTPException(422, "rows must not be empty")
    try:
        rows = pd.DataFrame([r.model_dump() for r in body.rows])
        rows["datetime"] = pd.to_datetime(rows["datetime"])
        errs = None
        if body.errors:
            errs = pd.DataFrame([e.model_dump() for e in body.errors])
            errs["datetime"] = pd.to_datetime(errs["datetime"])
    except Exception:
        raise HTTPException(422, "datetime values must be ISO 8601")
    state.merge(rows, errs)
    ids = sorted(set(rows["machineID"]) | (set(errs["machineID"]) if errs is not None else set()))
    results = state.rescore(ids)
    handle_new_scores(results)
    return {"machines": results}


@app.get("/api/metrics")
def metrics():
    path = ROOT / "ml" / "artifacts" / "metrics.json"
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {"available": False}


@app.post("/api/chat")
def chat(body: ChatBody):
    ag = _agent()
    m = _machine_or_404(body.machine_id) if body.machine_id is not None else None
    hist = state.history(body.machine_id) if body.machine_id is not None else []
    try:
        return ag.answer(body.message, m, hist)
    except Exception as e:
        raise HTTPException(502, f"Agent failed: {type(e).__name__}: {e}")


@app.post("/api/voice")
async def voice(audio: UploadFile = File(...), language: Optional[str] = Form(None)):
    ag = _agent()
    data = await audio.read()
    try:
        if language in ("en", "ur"):
            return ag.transcribe(data, audio.filename or "audio", language=language)
        return ag.transcribe(data, audio.filename or "audio")
    except Exception as e:
        raise HTTPException(502, f"Transcription failed: {type(e).__name__}: {e}")


@app.get("/api/work-orders")
def list_work_orders():
    return {"work_orders": workorders.list_orders()}


@app.post("/api/work-orders")
def create_work_order(body: WOBody):
    m = _machine_or_404(body.machine_id)
    return build_work_order(m, body.problem)


@app.patch("/api/work-orders/{wo_id}")
def update_work_order(wo_id: str, body: WOStatusBody):
    try:
        wo = workorders.set_status(wo_id, body.status)
    except ValueError as e:
        raise HTTPException(422, str(e))
    if wo is None:
        raise HTTPException(404, f"Unknown work order {wo_id}")
    return wo


def _config_payload() -> dict:
    raw = runtime_config.get()
    has_tg_token = bool(raw.get("telegram_bot_token") or os.getenv("TELEGRAM_BOT_TOKEN"))
    has_waha_key = bool(raw.get("waha_api_key") or os.getenv("WAHA_API_KEY"))
    # Never echo stored secrets back to the browser
    safe = {
        **raw,
        "telegram_bot_token": "__KEEP__" if raw.get("telegram_bot_token") else "",
        "waha_api_key": "__KEEP__" if raw.get("waha_api_key") else "",
    }
    return {
        "config": safe,
        "telegram_configured": has_tg_token,
        "default_chat_id_set": bool(os.getenv("TELEGRAM_CHAT_ID")),
        "waha_api_key_set": has_waha_key,
        "waha_status": alerts.waha_status(),
    }


@app.get("/api/config")
def get_config():
    return _config_payload()


@app.put("/api/config")
def put_config(body: ConfigPatchBody):
    try:
        runtime_config.update(body.model_dump(exclude_none=True))
    except ValueError as e:
        raise HTTPException(422, str(e))
    results = state.rescore(None)
    handle_new_scores(results)
    return {**_config_payload(), "machines": results}


@app.post("/api/config/reset")
def reset_config():
    runtime_config.reset()
    results = state.rescore(None)
    return {**_config_payload(), "machines": results}


@app.post("/api/config/test-alert")
def test_alert(body: TestAlertBody):
    chats = body.chat_ids if body.chat_ids is not None else ([body.chat_id] if body.chat_id else None)
    ok, detail = alerts.send_test_alert(
        channel=body.channel,
        chat_ids_override=chats,
        telegram_bot_token=body.telegram_bot_token,
        waha_url=body.waha_url,
        waha_session=body.waha_session,
        waha_api_key=body.waha_api_key,
    )
    return {"ok": ok, "detail": detail}


@app.get("/api/waha/status")
def waha_status_route(waha_url: Optional[str] = None, waha_session: Optional[str] = None):
    return alerts.waha_status(waha_url, waha_session)


@app.post("/api/waha/connect")
def waha_connect_route(body: WahaActionBody):
    return alerts.waha_connect(body.waha_url, body.waha_session, body.waha_api_key)


@app.post("/api/waha/disconnect")
def waha_disconnect_route(body: WahaActionBody):
    return alerts.waha_disconnect(body.waha_url, body.waha_session, body.waha_api_key)


def _ingest():
    _agent()
    try:
        from agent import ingest
        return ingest
    except Exception as e:
        raise HTTPException(503, f"Manual ingest unavailable: {type(e).__name__}: {e}")


@app.get("/api/manuals")
def list_manuals():
    ing = _ingest()
    manuals = ing.list_manuals()
    return {"manuals": manuals, "total_chunks": sum(m["chunks"] for m in manuals)}


@app.post("/api/manuals")
async def upload_manual(file: UploadFile = File(...)):
    ing = _ingest()
    data = await file.read()
    try:
        added = ing.add_manual(file.filename or "manual.pdf", data)
    except ValueError as e:
        raise HTTPException(422, str(e))
    except Exception as e:
        raise HTTPException(502, f"Indexing failed: {type(e).__name__}: {e}")
    manuals = ing.list_manuals()
    return {"added": added, "manuals": manuals, "total_chunks": sum(m["chunks"] for m in manuals)}


@app.delete("/api/manuals/{name}")
def delete_manual(name: str):
    ing = _ingest()
    if not ing.remove_manual(name):
        raise HTTPException(404, f"Custom manual '{name}' not found (built-in manuals cannot be deleted).")
    manuals = ing.list_manuals()
    return {"removed": name, "manuals": manuals, "total_chunks": sum(m["chunks"] for m in manuals)}
