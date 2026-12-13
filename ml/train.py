"""Train failure-prediction and component-classification models from data/raw/."""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import (
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)

from ml.features import COMPONENTS, FEATURE_COLUMNS, build_features

ROOT_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT_DIR / "data" / "raw"
SAMPLE_DIR = ROOT_DIR / "data" / "sample"
ARTIFACTS_DIR = ROOT_DIR / "ml" / "artifacts"
EXAMPLES_DIR = ROOT_DIR / "ml" / "examples"

SPLIT_DATE = pd.Timestamp("2015-09-01")
THRESHOLD_YELLOW = 0.30
THRESHOLD_RED = 0.60


def _build_labels(
    df: pd.DataFrame, failures: pd.DataFrame
) -> tuple[np.ndarray, np.ndarray]:
    """Label each row with whether a failure occurs in (t, t + 24h] and which component."""
    y_bin = np.zeros(len(df), dtype=int)
    y_comp = np.full(len(df), "none", dtype=object)

    if failures.empty:
        return y_bin, y_comp

    fail = failures.copy()
    fail["datetime"] = pd.to_datetime(fail["datetime"])

    # Index df by machineID for fast per-machine range checks
    for mid, grp in fail.groupby("machineID"):
        mask_m = (df["machineID"] == mid).to_numpy()
        if not mask_m.any():
            continue
        ts_m = df.loc[mask_m, "datetime"].to_numpy()
        idx_m = np.where(mask_m)[0]

        for _, row in grp.iterrows():
            f_time = row["datetime"].to_datetime64()
            f_start = f_time - np.timedelta64(24, "h")
            hit = (ts_m >= f_start) & (ts_m < f_time)
            hit_idx = idx_m[hit]
            y_bin[hit_idx] = 1
            y_comp[hit_idx] = row["failure"]

    return y_bin, y_comp


def _export_samples(
    telemetry: pd.DataFrame,
    errors: pd.DataFrame,
    maint: pd.DataFrame,
    failures: pd.DataFrame,
    machines: pd.DataFrame,
) -> None:
    """Export 7-day demo snapshot to data/sample/ and 48h example to ml/examples/."""
    SAMPLE_DIR.mkdir(parents=True, exist_ok=True)
    EXAMPLES_DIR.mkdir(parents=True, exist_ok=True)

    max_ts = pd.to_datetime(telemetry["datetime"]).max()
    # Pick a 7-day window near the end that includes failures
    sample_start = max_ts - pd.Timedelta(days=7)
    tel_s = telemetry[pd.to_datetime(telemetry["datetime"]) >= sample_start]
    err_s = errors[pd.to_datetime(errors["datetime"]) >= sample_start]
    mnt_s = maint[pd.to_datetime(maint["datetime"]) >= sample_start]
    fai_s = failures[pd.to_datetime(failures["datetime"]) >= sample_start]

    tel_s.to_csv(SAMPLE_DIR / "PdM_telemetry.csv", index=False)
    err_s.to_csv(SAMPLE_DIR / "PdM_errors.csv", index=False)
    mnt_s.to_csv(SAMPLE_DIR / "PdM_maint.csv", index=False)
    fai_s.to_csv(SAMPLE_DIR / "PdM_failures.csv", index=False)
    machines.to_csv(SAMPLE_DIR / "PdM_machines.csv", index=False)

    # 48h example for ml/check.py
    ex_start = max_ts - pd.Timedelta(hours=48)
    tel_ex = telemetry[pd.to_datetime(telemetry["datetime"]) >= ex_start]
    tel_ex.to_csv(EXAMPLES_DIR / "sample_telemetry.csv", index=False)


def main() -> None:
    print("Loading raw data from", RAW_DIR)
    telemetry = pd.read_csv(RAW_DIR / "PdM_telemetry.csv")
    errors = pd.read_csv(RAW_DIR / "PdM_errors.csv")
    failures = pd.read_csv(RAW_DIR / "PdM_failures.csv")
    maint = pd.read_csv(RAW_DIR / "PdM_maint.csv")
    machines = pd.read_csv(RAW_DIR / "PdM_machines.csv")

    print("Building features...")
    feat_df = build_features(telemetry, errors)
    y_bin, y_comp = _build_labels(feat_df, failures)

    train_mask = feat_df["datetime"] < SPLIT_DATE
    test_mask = feat_df["datetime"] >= SPLIT_DATE

    X_train = feat_df.loc[train_mask, FEATURE_COLUMNS].to_numpy(dtype=np.float32)
    y_train = y_bin[train_mask]
    X_test = feat_df.loc[test_mask, FEATURE_COLUMNS].to_numpy(dtype=np.float32)
    y_test = y_bin[test_mask]

    print(f"Train rows: {len(X_train)} (positives: {y_train.sum()})")
    print(f"Test rows:  {len(X_test)} (positives: {y_test.sum()})")

    print("Training binary failure model...")
    clf_bin = HistGradientBoostingClassifier(
        max_iter=200,
        learning_rate=0.08,
        max_depth=6,
        class_weight="balanced",
        random_state=42,
    )
    clf_bin.fit(X_train, y_train)

    y_prob = clf_bin.predict_proba(X_test)[:, 1]
    y_pred = (y_prob >= THRESHOLD_RED).astype(int)

    precision = float(precision_score(y_test, y_pred, zero_division=0))
    recall = float(recall_score(y_test, y_pred, zero_division=0))
    f1 = float(f1_score(y_test, y_pred, zero_division=0))
    roc_auc = float(roc_auc_score(y_test, y_prob))
    cm = confusion_matrix(y_test, y_pred).tolist()

    print(
        f"Test metrics @ {THRESHOLD_RED}: P={precision:.3f} R={recall:.3f} "
        f"F1={f1:.3f} AUC={roc_auc:.3f}"
    )

    print("Training component classifier...")
    comp_train_mask = train_mask.to_numpy() & (y_bin == 1)
    comp_test_mask = test_mask.to_numpy() & (y_bin == 1)

    clf_comp = HistGradientBoostingClassifier(
        max_iter=150,
        learning_rate=0.08,
        max_depth=6,
        random_state=42,
    )
    clf_comp.fit(
        feat_df.loc[comp_train_mask, FEATURE_COLUMNS].to_numpy(dtype=np.float32),
        y_comp[comp_train_mask],
    )

    comp_pred = clf_comp.predict(
        feat_df.loc[comp_test_mask, FEATURE_COLUMNS].to_numpy(dtype=np.float32)
    )
    comp_true = y_comp[comp_test_mask]
    per_component: dict[str, dict[str, float]] = {}
    for c in COMPONENTS:
        c_true = (comp_true == c).astype(int)
        c_pred = (comp_pred == c).astype(int)
        per_component[c] = {
            "precision": round(float(precision_score(c_true, c_pred, zero_division=0)), 4),
            "recall": round(float(recall_score(c_true, c_pred, zero_division=0)), 4),
            "f1": round(float(f1_score(c_true, c_pred, zero_division=0)), 4),
        }

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "binary_model": clf_bin,
            "component_model": clf_comp,
            "feature_columns": FEATURE_COLUMNS,
            "component_classes": list(clf_comp.classes_),
        },
        ARTIFACTS_DIR / "model.pkl",
        compress=3,
    )

    with open(ARTIFACTS_DIR / "thresholds.json", "w", encoding="utf-8") as f:
        json.dump({"yellow": THRESHOLD_YELLOW, "red": THRESHOLD_RED}, f, indent=2)

    metrics = {
        "label": "failure within next 24h",
        "split": "time-based: train Jan-Aug 2015, test Sep-Dec 2015",
        "threshold_red": THRESHOLD_RED,
        "threshold_yellow": THRESHOLD_YELLOW,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "roc_auc": round(roc_auc, 4),
        "confusion_matrix": cm,
        "per_component": per_component,
    }
    with open(ARTIFACTS_DIR / "metrics.json", "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    print("Exporting sample data and examples...")
    _export_samples(telemetry, errors, maint, failures, machines)
    print("Done! Artifacts saved to", ARTIFACTS_DIR)


if __name__ == "__main__":
    main()
