"""Shared feature engineering for training and inference."""

from __future__ import annotations

import numpy as np
import pandas as pd

SENSORS = ["volt", "rotate", "pressure", "vibration"]
ERROR_TYPES = ["error1", "error2", "error3", "error4", "error5"]
COMPONENTS = ["comp1", "comp2", "comp3", "comp4"]

FEATURE_COLUMNS: list[str] = (
    SENSORS
    + [f"{s}_mean_24h" for s in SENSORS]
    + [f"{s}_std_24h" for s in SENSORS]
    + [f"{s}_mean_48h" for s in SENSORS]
    + [f"{s}_change_pct_24h" for s in SENSORS]
    + [f"{e}_count_24h" for e in ERROR_TYPES]
    + [f"{e}_count_48h" for e in ERROR_TYPES]
    + ["error_count_24h", "error_count_48h"]
)


def build_features(
    telemetry: pd.DataFrame,
    errors: pd.DataFrame | None = None,
    as_of: pd.Timestamp | None = None,
    only_latest: bool = False,
) -> pd.DataFrame:
    """Build model features from raw telemetry and optional error logs.

    Args:
        telemetry: Raw telemetry with columns [datetime, machineID, volt, rotate, pressure, vibration].
        errors: Optional error logs with columns [datetime, machineID, errorID].
        as_of: Optional cutoff timestamp. If only_latest=True, scores each machine at its latest
               timestamp <= as_of (or latest overall if as_of is None).
        only_latest: If True, return one row per machine (the latest row <= as_of) for fast inference.

    Returns:
        DataFrame with columns [datetime, machineID] + FEATURE_COLUMNS.
    """
    if telemetry.empty:
        return pd.DataFrame(columns=["datetime", "machineID"] + FEATURE_COLUMNS)

    df = telemetry.copy()
    df["datetime"] = pd.to_datetime(df["datetime"])
    if as_of is not None:
        as_of_ts = pd.to_datetime(as_of)
        df = df[df["datetime"] <= as_of_ts]
        if df.empty:
            return pd.DataFrame(columns=["datetime", "machineID"] + FEATURE_COLUMNS)

    df = df.sort_values(["machineID", "datetime"]).reset_index(drop=True)

    # Fill any missing sensor values safely
    for s in SENSORS:
        df[s] = pd.to_numeric(df[s], errors="coerce")
        df[s] = df.groupby("machineID")[s].ffill().bfill()
        median_val = df[s].median()
        df[s] = df[s].fillna(0.0 if pd.isna(median_val) else median_val)

    # Rolling 24h and 48h sensor stats per machine (hourly data -> 24 and 48 rows)
    grouped = df.groupby("machineID", group_keys=False)
    for s in SENSORS:
        mean_24 = grouped[s].transform(lambda x: x.rolling(24, min_periods=1).mean())
        std_24 = grouped[s].transform(lambda x: x.rolling(24, min_periods=1).std()).fillna(0.0)
        mean_48 = grouped[s].transform(lambda x: x.rolling(48, min_periods=1).mean())
        df[f"{s}_mean_24h"] = mean_24
        df[f"{s}_std_24h"] = std_24
        df[f"{s}_mean_48h"] = mean_48
        # Percentage change vs 24h mean
        denom = mean_24.replace(0.0, np.nan)
        df[f"{s}_change_pct_24h"] = ((df[s] - mean_24) / denom * 100.0).fillna(0.0)

    # Error counts in 24h and 48h windows
    for e in ERROR_TYPES:
        df[f"{e}_count_24h"] = 0.0
        df[f"{e}_count_48h"] = 0.0
    df["error_count_24h"] = 0.0
    df["error_count_48h"] = 0.0

    if errors is not None and not errors.empty:
        err = errors.copy()
        err["datetime"] = pd.to_datetime(err["datetime"])
        if as_of is not None:
            err = err[err["datetime"] <= pd.to_datetime(as_of)]

        if not err.empty:
            # Pivot error counts by (machineID, datetime)
            err_pivot = (
                err.assign(val=1.0)
                .pivot_table(
                    index=["machineID", "datetime"],
                    columns="errorID",
                    values="val",
                    aggfunc="sum",
                    fill_value=0.0,
                )
                .reset_index()
            )
            for e in ERROR_TYPES:
                if e not in err_pivot.columns:
                    err_pivot[e] = 0.0

            merged_err = df[["machineID", "datetime"]].merge(
                err_pivot[["machineID", "datetime"] + ERROR_TYPES],
                on=["machineID", "datetime"],
                how="left",
            ).fillna(0.0)

            err_grouped = merged_err.groupby("machineID", group_keys=False)
            total_24 = np.zeros(len(df), dtype=float)
            total_48 = np.zeros(len(df), dtype=float)
            for e in ERROR_TYPES:
                c24 = err_grouped[e].transform(lambda x: x.rolling(24, min_periods=1).sum()).to_numpy()
                c48 = err_grouped[e].transform(lambda x: x.rolling(48, min_periods=1).sum()).to_numpy()
                df[f"{e}_count_24h"] = c24
                df[f"{e}_count_48h"] = c48
                total_24 += c24
                total_48 += c48
            df["error_count_24h"] = total_24
            df["error_count_48h"] = total_48

    if only_latest:
        df = df.groupby("machineID", as_index=False).tail(1).reset_index(drop=True)

    return df[["datetime", "machineID"] + FEATURE_COLUMNS]
