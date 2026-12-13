"""Work orders: in-memory list persisted to api/data/work_orders.json."""

from __future__ import annotations

import json
import threading
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
STORE = HERE / "data" / "work_orders.json"
LOCK = threading.RLock()
_orders: list[dict] = []
_loaded = False


def _roster() -> list[str]:
    try:
        from . import config as cfg_mod
        r = cfg_mod.get().get("roster")
        if isinstance(r, list) and r:
            return r
    except Exception:
        pass
    try:
        return json.loads((HERE / "roster.json").read_text(encoding="utf-8"))
    except Exception:
        return ["Technician A (Line 1)"]


def _load() -> None:
    global _loaded
    if _loaded:
        return
    _loaded = True
    try:
        _orders.extend(json.loads(STORE.read_text(encoding="utf-8")))
    except Exception:
        pass


def _save() -> None:
    try:
        STORE.parent.mkdir(parents=True, exist_ok=True)
        STORE.write_text(json.dumps(_orders, indent=2), encoding="utf-8")
    except Exception:
        pass


def list_orders() -> list[dict]:
    with LOCK:
        _load()
        return list(reversed(_orders))


def priority_for(status: str) -> str:
    return {"red": "high", "yellow": "medium"}.get(status, "low")


def create(machine: dict, problem: str | None, steps: list, citations: list) -> dict:
    with LOCK:
        _load()
        n = len(_orders) + 1
        comp = machine.get("likely_component")
        wo = {
            "id": f"WO-{n:04d}",
            "created_at": datetime.now().replace(microsecond=0).isoformat(),
            "machine_id": machine["machine_id"],
            "problem": problem or (f"Predicted failure risk {machine['failure_prob']:.0%}"
                                   + (f", likely {comp}" if comp else "")
                                   + f": {machine['reasons'][0]['text']}"),
            "priority": priority_for(machine["status"]),
            "likely_component": comp,
            "steps": steps,
            "citations": citations,
            "assigned_to": _roster()[(n - 1) % len(_roster())],
            "status": "open",
            "alert_sent": False,
        }
        _orders.append(wo)
        _save()
        return wo


def mark_alert(wo: dict, sent: bool) -> None:
    with LOCK:
        wo["alert_sent"] = sent
        _save()


def set_status(wo_id: str, status: str) -> dict | None:
    if status not in ("open", "done"):
        raise ValueError("status must be 'open' or 'done'")
    with LOCK:
        _load()
        for wo in _orders:
            if wo["id"] == wo_id:
                wo["status"] = status
                _save()
                return wo
        return None


def reset() -> None:
    """For tests."""
    global _loaded
    with LOCK:
        _orders.clear()
        _loaded = True
