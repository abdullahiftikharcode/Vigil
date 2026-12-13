"""Inference entrypoint for the failure-prediction model."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from ml.features import COMPONENTS, ERROR_TYPES, SENSORS, build_features

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"

_MODEL_BUNDLE: dict[str, Any] | None = None
_THRESHOLDS: dict[str, float] | None = None


def _load_artifacts() -> tuple[dict[str, Any], dict[str, float]]:
    global _MODEL_BUNDLE, _THRESHOLDS
    if _MODEL_BUNDLE is None:
        _MODEL_BUNDLE = joblib.load(ARTIFACTS_DIR / "model.pkl")
    if _THRESHOLDS is None:
        with open(ARTIFACTS_DIR / "thresholds.json", encoding="utf-8") as f:
            _THRESHOLDS = json.load(f)
    return _MODEL_BUNDLE, _THRESHOLDS


BASELINE = {
    "volt": 170.0,
    "rotate": 446.0,
    "pressure": 100.0,
    "vibration": 40.0,
}


def _build_reasons(
    row: pd.Series,
    status: str,
    baselines: dict[str, float] | None = None,
) -> list[dict[str, Any]]:
    """Generate 1-3 plain-English reasons ordered by importance."""
    base_map = baselines or BASELINE
    candidates: list[tuple[float, dict[str, Any]]] = []

    for s in SENSORS:
        pct = float(row[f"{s}_change_pct_24h"])
        if abs(pct) >= 5.0:
            direction = "up" if pct > 0 else "down"
            candidates.append(
                (
                    abs(pct),
                    {
                        "feature": s,
                        "change_pct": round(pct, 1),
                        "text": f"{s.capitalize()} {direction} {abs(pct):.0f}% compared with its 24-hour average",
                    },
                )
            )
        else:
            # For single-row / short-history inputs, compare against normal operating baseline
            base = float(base_map.get(s, BASELINE[s]))
            base_pct = (float(row[s]) - base) / base * 100.0
            if abs(base_pct) >= 15.0 or (status != "green" and abs(base_pct) >= 8.0):
                direction = "above" if base_pct > 0 else "below"
                candidates.append(
                    (
                        abs(base_pct),
                        {
                            "feature": s,
                            "change_pct": round(base_pct, 1),
                            "text": f"{s.capitalize()} is {abs(base_pct):.0f}% {direction} normal baseline ({float(row[s]):.1f} vs {base:.0f})",
                        },
                    )
                )

    for e in ERROR_TYPES:
        cnt = int(round(float(row[f"{e}_count_48h"])))
        if cnt > 0:
            candidates.append(
                (
                    100.0 + cnt * 10.0,
                    {
                        "feature": "error_count_48h",
                        "change_pct": None,
                        "text": f"{cnt} {e} event{'s' if cnt != 1 else ''} in the last 48 hours",
                    },
                )
            )

    candidates.sort(key=lambda x: x[0], reverse=True)
    reasons = [item[1] for item in candidates[:3]]

    if not reasons:
        if status == "green":
            reasons.append(
                {
                    "feature": "vibration",
                    "change_pct": 0.0,
                    "text": "All sensor readings and error counts are within normal range",
                }
            )
        else:
            top_s = max(SENSORS, key=lambda s: abs(float(row[s]) - float(base_map.get(s, BASELINE[s]))) / float(base_map.get(s, BASELINE[s])))
            b_val = float(base_map.get(top_s, BASELINE[top_s]))
            base_pct = round((float(row[top_s]) - b_val) / b_val * 100.0, 1)
            reasons.append(
                {
                    "feature": top_s,
                    "change_pct": base_pct,
                    "text": f"Combined sensor pattern indicates elevated failure risk ({top_s} at {float(row[top_s]):.1f})",
                }
            )
    return reasons


def predict(
    telemetry: pd.DataFrame,
    errors: pd.DataFrame | None = None,
    as_of: pd.Timestamp | None = None,
    *,
    thresholds: dict[str, float] | None = None,
    baselines: dict[str, float] | None = None,
    spike_red_pct: float = 50.0,
) -> list[dict[str, Any]]:
    """Score each machine in telemetry for 24-hour failure risk.

    Args:
        telemetry: Raw telemetry rows (same columns as PdM_telemetry.csv).
        errors: Optional raw error rows (same columns as PdM_errors.csv).
        as_of: Optional scoring timestamp. Defaults to latest timestamp in telemetry.
        thresholds: Optional override {"yellow": float, "red": float}.
        baselines: Optional sensor baselines for single-row reason comparisons.
        spike_red_pct: Percentage jump vs 24h mean that triggers immediate red risk.

    Returns:
        List of prediction dicts, one per machineID found in telemetry.
    """
    if telemetry is None or telemetry.empty:
        return []

    bundle, default_thresholds = _load_artifacts()
    active_thresholds = thresholds or default_thresholds
    feat_cols: list[str] = bundle["feature_columns"]
    clf_bin = bundle["binary_model"]
    clf_comp = bundle["component_model"]
    comp_classes: list[str] = bundle["component_classes"]

    feat_df = build_features(telemetry, errors=errors, as_of=as_of, only_latest=True)
    if feat_df.empty:
        return []

    X = feat_df[feat_cols].to_numpy(dtype=np.float32)
    fail_probs = clf_bin.predict_proba(X)[:, 1]
    comp_probs_raw = clf_comp.predict_proba(X)

    yellow_cut = float(active_thresholds["yellow"])
    red_cut = float(active_thresholds["red"])
    spike_severe_pct = max(float(spike_red_pct) * 1.6, float(spike_red_pct) + 25.0)

    results: list[dict[str, Any]] = []
    for idx, row in feat_df.iterrows():
        prob = float(np.clip(fail_probs[idx], 0.0, 1.0))

        # Guard against sudden live sensor spikes above 24h mean
        max_spike_pct = max(abs(float(row[f"{s}_change_pct_24h"])) for s in SENSORS)
        if max_spike_pct >= spike_severe_pct:
            prob = max(prob, min(0.95, max(red_cut + 0.15, 0.85)))
        elif max_spike_pct >= float(spike_red_pct):
            prob = max(prob, red_cut)

        if prob >= red_cut:
            status = "red"
        elif prob >= yellow_cut:
            status = "yellow"
        else:
            status = "green"

        # Map component probabilities
        c_probs = {c: 0.0 for c in COMPONENTS}
        for c_idx, c_name in enumerate(comp_classes):
            if c_name in c_probs:
                c_probs[c_name] = round(float(comp_probs_raw[idx, c_idx] * prob), 4)

        likely_component = (
            None
            if status == "green"
            else max(c_probs, key=lambda k: c_probs[k])
        )

        results.append(
            {
                "machine_id": int(row["machineID"]),
                "as_of": pd.Timestamp(row["datetime"]).isoformat(),
                "failure_prob": round(prob, 4),
                "status": status,
                "likely_component": likely_component,
                "component_probs": c_probs,
                "reasons": _build_reasons(row, status, baselines=baselines),
                "sensor_snapshot": {
                    s: round(float(row[s]), 2) for s in SENSORS
                },
            }
        )

    return results
