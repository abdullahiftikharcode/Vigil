"""Contract validation script for ml/predict.py."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pandas as pd

from ml.predict import predict

ML_DIR = Path(__file__).resolve().parent
SAMPLE_CSV = ML_DIR / "examples" / "sample_telemetry.csv"
CHECK_MD = ML_DIR / "check.md"

ALLOWED_STATUS = {"green", "yellow", "red"}
ALLOWED_COMPS = {"comp1", "comp2", "comp3", "comp4"}
REQUIRED_SENSORS = {"volt", "rotate", "pressure", "vibration"}


def _validate_record(rec: dict[str, Any]) -> None:
    required_keys = {
        "machine_id",
        "as_of",
        "failure_prob",
        "status",
        "likely_component",
        "component_probs",
        "reasons",
        "sensor_snapshot",
    }
    missing = required_keys - set(rec.keys())
    assert not missing, f"Missing keys: {missing}"

    assert isinstance(rec["machine_id"], int), "machine_id must be int"
    assert isinstance(rec["as_of"], str), "as_of must be ISO str"
    pd.Timestamp(rec["as_of"])  # must parse

    prob = rec["failure_prob"]
    assert isinstance(prob, float) and 0.0 <= prob <= 1.0, f"Invalid failure_prob: {prob}"

    status = rec["status"]
    assert status in ALLOWED_STATUS, f"Invalid status: {status}"

    comp = rec["likely_component"]
    if status == "green":
        assert comp is None, f"likely_component must be None when green, got {comp}"
    else:
        assert comp in ALLOWED_COMPS, f"Invalid likely_component: {comp}"

    c_probs = rec["component_probs"]
    assert isinstance(c_probs, dict) and set(c_probs.keys()) == ALLOWED_COMPS

    reasons = rec["reasons"]
    assert isinstance(reasons, list) and 1 <= len(reasons) <= 3, "reasons must have 1-3 items"
    for r in reasons:
        assert {"feature", "change_pct", "text"}.issubset(r.keys())
        assert isinstance(r["text"], str) and len(r["text"]) > 0

    snap = rec["sensor_snapshot"]
    assert isinstance(snap, dict) and set(snap.keys()) == REQUIRED_SENSORS


def main() -> None:
    try:
        assert SAMPLE_CSV.exists(), f"Missing {SAMPLE_CSV}"
        sample_df = pd.read_csv(SAMPLE_CSV)

        # 1. Full sample_telemetry.csv
        preds = predict(sample_df)
        assert len(preds) > 0, "No predictions returned for sample_telemetry.csv"
        for rec in preds:
            _validate_record(rec)

        # 2. Single-row input
        single_row = sample_df.iloc[[0]].copy()
        single_preds = predict(single_row)
        assert len(single_preds) == 1, "Single-row input must return 1 prediction"
        _validate_record(single_preds[0])

        # 3. Unseen machine ID
        unseen = sample_df.iloc[[0]].copy()
        unseen["machineID"] = 999999
        unseen_preds = predict(unseen)
        assert len(unseen_preds) == 1, "Unseen machine ID must return 1 prediction"
        assert unseen_preds[0]["machine_id"] == 999999
        _validate_record(unseen_preds[0])

        CHECK_MD.write_text("pass\n", encoding="utf-8")
        print(f"pass ({len(preds)} machines validated)")
    except Exception as exc:
        CHECK_MD.write_text(f"fail: {exc}\n", encoding="utf-8")
        print(f"fail: {exc}")
        raise


if __name__ == "__main__":
    main()
