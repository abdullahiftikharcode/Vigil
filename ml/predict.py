"""Failure prediction: the function the app calls.

STUB. Until the trained model lands, this scores machines with a simple
trend heuristic so the app can be built against the real output shape.
The ML owner replaces the body of `predict()` and keeps its signature.
Contract: _shared/prediction-contract.md
"""

from __future__ import annotations

import pandas as pd

SENSORS = ["volt", "rotate", "pressure", "vibration"]
COMPONENTS = ["comp1", "comp2", "comp3", "comp4"]
# Which component each sensor most often points at in the stub. Not learned.
SENSOR_TO_COMPONENT = {"volt": "comp1", "rotate": "comp2", "pressure": "comp3", "vibration": "comp4"}
THRESHOLD_YELLOW = 0.3
THRESHOLD_RED = 0.6


def _status(prob: float) -> str:
    if prob >= THRESHOLD_RED:
        return "red"
    if prob >= THRESHOLD_YELLOW:
        return "yellow"
    return "green"


def _score_machine(rows: pd.DataFrame, errs: pd.DataFrame | None, as_of: pd.Timestamp) -> dict:
    rows = rows.sort_values("datetime")
    latest = rows.iloc[-1]
    window = rows[rows["datetime"] > as_of - pd.Timedelta(hours=24)]

    reasons = []
    worst_sensor, worst_change = None, 0.0
    if len(window) >= 2:
        for s in SENSORS:
            mean = window[s].mean()
            if mean:
                change = (latest[s] - mean) / abs(mean) * 100
                if abs(change) > abs(worst_change):
                    worst_sensor, worst_change = s, change
                if abs(change) >= 10:
                    word = "up" if change > 0 else "down"
                    reasons.append({
                        "feature": s,
                        "change_pct": round(float(change), 1),
                        "text": f"{s.capitalize()} {word} {abs(change):.0f}% compared with its 24-hour average",
                    })

    error_count = 0
    if errs is not None and len(errs):
        recent = errs[errs["datetime"] > as_of - pd.Timedelta(hours=48)]
        error_count = len(recent)
        if error_count:
            top = recent["errorID"].value_counts().index[0]
            reasons.append({
                "feature": "error_count_48h",
                "change_pct": None,
                "text": f"{error_count} error events in the last 48 hours (mostly {top})",
            })

    if len(window) < 2 and error_count == 0:
        # Too little history to judge: low-confidence yellow, as the contract allows.
        prob = THRESHOLD_YELLOW
        reasons = [{"feature": "history", "change_pct": None,
                    "text": "Not enough recent readings to judge; watch this machine"}]
    else:
        prob = min(0.99, abs(worst_change) / 50 + 0.1 * error_count)

    reasons.sort(key=lambda r: abs(r["change_pct"] or 0), reverse=True)
    reasons = reasons[:3] or [{"feature": "all_sensors", "change_pct": None,
                               "text": "All sensors within their normal range"}]

    status = _status(prob)
    component = SENSOR_TO_COMPONENT.get(worst_sensor, "comp1") if status != "green" else None
    comp_probs = {c: round(prob * (0.7 if c == component else 0.1), 3) for c in COMPONENTS}

    return {
        "machine_id": int(latest["machineID"]),
        "as_of": as_of.isoformat(),
        "failure_prob": round(float(prob), 3),
        "status": status,
        "likely_component": component,
        "component_probs": comp_probs,
        "reasons": reasons,
        "sensor_snapshot": {s: round(float(latest[s]), 2) for s in SENSORS},
    }


def predict(telemetry: pd.DataFrame,
            errors: pd.DataFrame | None = None,
            as_of: pd.Timestamp | None = None) -> list[dict]:
    telemetry = telemetry.copy()
    telemetry["datetime"] = pd.to_datetime(telemetry["datetime"])
    if errors is not None:
        errors = errors.copy()
        errors["datetime"] = pd.to_datetime(errors["datetime"])
    as_of = pd.Timestamp(as_of) if as_of is not None else telemetry["datetime"].max()

    results = []
    for machine_id, rows in telemetry[telemetry["datetime"] <= as_of].groupby("machineID"):
        errs = errors[errors["machineID"] == machine_id] if errors is not None else None
        results.append(_score_machine(rows, errs, as_of))
    return sorted(results, key=lambda r: r["failure_prob"], reverse=True)
