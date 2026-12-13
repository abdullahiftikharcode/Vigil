"""Runtime configuration persisted to api/data/config.json (Modal Volume safe)."""

from __future__ import annotations

import json
import os
import threading
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
STORE = HERE / "data" / "config.json"
LOCK = threading.RLock()

_loaded = False
_cfg: dict[str, Any] = {}


def _default_thresholds() -> tuple[float, float]:
    try:
        t = json.loads((ROOT / "ml" / "artifacts" / "thresholds.json").read_text(encoding="utf-8"))
        return float(t.get("yellow", 0.30)), float(t.get("red", 0.60))
    except Exception:
        return 0.30, 0.60


def _default_roster() -> list[str]:
    try:
        r = json.loads((HERE / "roster.json").read_text(encoding="utf-8"))
        if isinstance(r, list) and r:
            return [str(x).strip() for x in r if str(x).strip()]
    except Exception:
        pass
    return ["Technician A (Line 1)", "Technician B (Line 2)", "Technician C (Line 3)", "Technician D (Night shift)"]


def defaults() -> dict[str, Any]:
    y, r = _default_thresholds()
    return {
        "threshold_yellow": y,
        "threshold_red": r,
        "spike_red_pct": 50.0,
        "baselines": {
            "volt": 170.0,
            "rotate": 446.0,
            "pressure": 100.0,
            "vibration": 40.0,
        },
        "roster": _default_roster(),
        "telegram_enabled": True,
        "telegram_chat_id": "",
        "waha_enabled": bool(os.getenv("WAHA_URL")),
        "waha_url": os.getenv("WAHA_URL", "").strip().rstrip("/"),
        "waha_session": os.getenv("WAHA_SESSION", "default").strip() or "default",
        "waha_chat_id": os.getenv("WAHA_CHAT_ID", "").strip(),
        "waha_api_key": "",
        "default_voice_lang": "auto",
    }


def _load() -> None:
    global _loaded, _cfg
    if _loaded:
        return
    _loaded = True
    _cfg = defaults()
    try:
        saved = json.loads(STORE.read_text(encoding="utf-8"))
        if isinstance(saved, dict):
            _merge_into(_cfg, saved)
    except Exception:
        pass


def _merge_into(target: dict[str, Any], patch: dict[str, Any]) -> None:
    for k in ("threshold_yellow", "threshold_red", "spike_red_pct"):
        if k in patch and patch[k] is not None:
            target[k] = float(patch[k])
    if isinstance(patch.get("baselines"), dict):
        for s in ("volt", "rotate", "pressure", "vibration"):
            if s in patch["baselines"] and patch["baselines"][s] is not None:
                target["baselines"][s] = float(patch["baselines"][s])
    if isinstance(patch.get("roster"), list):
        cleaned = [str(x).strip() for x in patch["roster"] if str(x).strip()]
        if cleaned:
            target["roster"] = cleaned
    if "telegram_enabled" in patch and patch["telegram_enabled"] is not None:
        target["telegram_enabled"] = bool(patch["telegram_enabled"])
    if "telegram_chat_id" in patch and patch["telegram_chat_id"] is not None:
        target["telegram_chat_id"] = str(patch["telegram_chat_id"]).strip()
    if "waha_enabled" in patch and patch["waha_enabled"] is not None:
        target["waha_enabled"] = bool(patch["waha_enabled"])
    if "waha_url" in patch and patch["waha_url"] is not None:
        target["waha_url"] = str(patch["waha_url"]).strip().rstrip("/")
    if "waha_session" in patch and patch["waha_session"] is not None:
        target["waha_session"] = str(patch["waha_session"]).strip() or "default"
    if "waha_chat_id" in patch and patch["waha_chat_id"] is not None:
        target["waha_chat_id"] = str(patch["waha_chat_id"]).strip()
    if "waha_api_key" in patch and patch["waha_api_key"] is not None:
        val = str(patch["waha_api_key"]).strip()
        if val != "__KEEP__":
            target["waha_api_key"] = val
    if patch.get("default_voice_lang") in ("auto", "en", "ur"):
        target["default_voice_lang"] = patch["default_voice_lang"]


def _save() -> None:
    try:
        STORE.parent.mkdir(parents=True, exist_ok=True)
        STORE.write_text(json.dumps(_cfg, indent=2), encoding="utf-8")
    except Exception:
        pass


def get() -> dict[str, Any]:
    with LOCK:
        _load()
        return json.loads(json.dumps(_cfg))


def update(patch: dict[str, Any]) -> dict[str, Any]:
    with LOCK:
        _load()
        candidate = json.loads(json.dumps(_cfg))
        _merge_into(candidate, patch)

        y = candidate["threshold_yellow"]
        r = candidate["threshold_red"]
        if not (0.05 <= y < r <= 0.95):
            raise ValueError("Thresholds must satisfy 0.05 <= yellow < red <= 0.95")
        if not (15.0 <= candidate["spike_red_pct"] <= 200.0):
            raise ValueError("Spike sensitivity must be between 15% and 200%")
        for s, val in candidate["baselines"].items():
            if val <= 0:
                raise ValueError(f"Baseline for {s} must be positive")
        if not candidate["roster"]:
            raise ValueError("Technician roster cannot be empty")
        if candidate["waha_url"] and not candidate["waha_url"].startswith(("http://", "https://")):
            raise ValueError("WAHA URL must start with http:// or https://")

        _cfg.clear()
        _cfg.update(candidate)
        _save()
        return json.loads(json.dumps(_cfg))


def reset() -> dict[str, Any]:
    with LOCK:
        global _loaded
        _loaded = True
        _cfg.clear()
        _cfg.update(defaults())
        _save()
        return json.loads(json.dumps(_cfg))
