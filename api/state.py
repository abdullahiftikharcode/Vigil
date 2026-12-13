"""Machine state: data loading, scoring cache, history."""

from __future__ import annotations

import sys
import threading
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ml.predict import predict  # noqa: E402

SAMPLE_DIR = ROOT / "data" / "sample"
TELE_COLS = ["datetime", "machineID", "volt", "rotate", "pressure", "vibration"]
SCORE_WINDOW_H = 48
HISTORY_DAYS = 90
LOCK = threading.RLock()


def _empty(cols):
    return pd.DataFrame({c: [] for c in cols})


def _read(folder: Path, name: str, cols: list[str]) -> pd.DataFrame:
    path = folder / name
    if not path.exists():
        return _empty(cols)
    df = pd.read_csv(path)
    df["datetime"] = pd.to_datetime(df["datetime"])
    return df


def synthetic(machines: int = 100, seed: int = 42):
    rng = np.random.default_rng(seed)
    end = pd.Timestamp("2015-12-31 23:00")
    times = pd.date_range(end=end, periods=7 * 24, freq="h")
    n = len(times)
    frames = []
    drift = {7: 1.8, 23: 1.6, 41: 1.5, 58: 1.35, 77: 1.25, 90: 1.7}  # machine -> vibration/pressure/volt factor
    for m in range(1, machines + 1):
        df = pd.DataFrame({
            "datetime": times, "machineID": m,
            "volt": rng.normal(170, 8, n), "rotate": rng.normal(450, 30, n),
            "pressure": rng.normal(100, 6, n), "vibration": rng.normal(40, 3, n),
        })
        if m in drift:
            ramp = np.clip((np.arange(n) - (n - 24)) / 24, 0, 1)  # 0 until the last 24h, then up
            f = 1 + (drift[m] - 1) * ramp
            for s in ("vibration", "pressure", "volt"):
                df[s] = df[s] * f
        frames.append(df)
    tele = pd.concat(frames, ignore_index=True)

    start = end - pd.Timedelta(days=90)
    err_rows, maint_rows, fail_rows = [], [], []
    for m in range(1, machines + 1):
        for _ in range(rng.integers(0, 5)):
            err_rows.append((start + pd.Timedelta(hours=int(rng.integers(0, 90 * 24))), m, f"error{rng.integers(1, 6)}"))
        for _ in range(rng.integers(0, 3)):
            maint_rows.append((start + pd.Timedelta(hours=int(rng.integers(0, 90 * 24))), m, f"comp{rng.integers(1, 5)}"))
        if rng.random() < 0.15:
            fail_rows.append((start + pd.Timedelta(hours=int(rng.integers(0, 90 * 24))), m, f"comp{rng.integers(1, 5)}"))
    for m in drift:  # recent errors on the drifting machines
        for h in (30, 12, 5):
            err_rows.append((end - pd.Timedelta(hours=h), m, "error4"))
    errors = pd.DataFrame(err_rows, columns=["datetime", "machineID", "errorID"])
    maint = pd.DataFrame(maint_rows, columns=["datetime", "machineID", "comp"])
    failures = pd.DataFrame(fail_rows, columns=["datetime", "machineID", "failure"])
    return tele, errors, maint, failures


class State:
    def __init__(self) -> None:
        self.source = "synthetic"
        self.telemetry = _empty(TELE_COLS)
        self.errors = _empty(["datetime", "machineID", "errorID"])
        self.maint = _empty(["datetime", "machineID", "comp"])
        self.failures = _empty(["datetime", "machineID", "failure"])
        self.scores: dict[int, dict] = {}
        self.load()

    def load(self) -> None:
        with LOCK:
            if (SAMPLE_DIR / "PdM_telemetry.csv").exists():
                self.source = "sample"
                self.telemetry = _read(SAMPLE_DIR, "PdM_telemetry.csv", TELE_COLS)
                self.errors = _read(SAMPLE_DIR, "PdM_errors.csv", ["datetime", "machineID", "errorID"])
                self.maint = _read(SAMPLE_DIR, "PdM_maint.csv", ["datetime", "machineID", "comp"])
                self.failures = _read(SAMPLE_DIR, "PdM_failures.csv", ["datetime", "machineID", "failure"])
            else:
                self.source = "synthetic"
                self.telemetry, self.errors, self.maint, self.failures = synthetic()
            self.scores = {}
            self.rescore(None)

    @property
    def as_of(self) -> str:
        return pd.Timestamp(self.telemetry["datetime"].max()).isoformat()

    def _window(self, ids=None):
        tele, errs = self.telemetry, self.errors
        if ids is not None:
            tele = tele[tele["machineID"].isin(ids)]
            errs = errs[errs["machineID"].isin(ids)]
        if tele.empty:
            return tele, errs, None
        if ids is not None:
            # Keep each machine's own 48h window so mixed timestamps never drop a machine
            m_end = tele.groupby("machineID")["datetime"].transform("max")
            tele_w = tele[tele["datetime"] > m_end - pd.Timedelta(hours=SCORE_WINDOW_H)]
            err_max = tele.groupby("machineID")["datetime"].max()
            if not errs.empty:
                e_end = errs["machineID"].map(err_max)
                errs_w = errs[e_end.notna() & (errs["datetime"] > e_end - pd.Timedelta(hours=SCORE_WINDOW_H))]
            else:
                errs_w = errs
            return tele_w, errs_w, None
        end = tele["datetime"].max()
        cut = end - pd.Timedelta(hours=SCORE_WINDOW_H)
        return tele[tele["datetime"] > cut], errs[errs["datetime"] > cut], end

    def rescore(self, ids) -> list[dict]:
        """Score all machines (ids=None) or only `ids`; update the cache; return results."""
        with LOCK:
            tele, errs, end = self._window(ids)
            if tele.empty:
                return []
            try:
                from . import config as cfg_mod
                c = cfg_mod.get()
                results = predict(
                    tele,
                    errs,
                    as_of=end,
                    thresholds={"yellow": c["threshold_yellow"], "red": c["threshold_red"]},
                    baselines=c["baselines"],
                    spike_red_pct=c["spike_red_pct"],
                )
            except TypeError:
                results = predict(tele, errs, as_of=end)
            for r in results:
                self.scores[r["machine_id"]] = r
            return results

    def machines(self) -> list[dict]:
        with LOCK:
            return sorted(self.scores.values(), key=lambda r: r["failure_prob"], reverse=True)

    def merge(self, rows: pd.DataFrame, errors: pd.DataFrame | None) -> None:
        with LOCK:
            self.telemetry = (pd.concat([self.telemetry, rows[TELE_COLS]], ignore_index=True)
                              .drop_duplicates(["datetime", "machineID"], keep="last"))
            if errors is not None and len(errors):
                self.errors = (pd.concat([self.errors, errors[["datetime", "machineID", "errorID"]]], ignore_index=True)
                               .drop_duplicates(["datetime", "machineID", "errorID"]))

    def history(self, machine_id: int) -> list[dict]:
        with LOCK:
            end = pd.Timestamp(self.telemetry["datetime"].max())
            cut = end - pd.Timedelta(days=HISTORY_DAYS)
            ev = []
            for df, kind, col, fmt in (
                (self.errors, "error", "errorID", "{}"),
                (self.maint, "maint", "comp", "{} replaced"),
                (self.failures, "failure", "failure", "{} failed"),
            ):
                if df.empty:
                    continue
                sub = df[(df["machineID"] == machine_id) & (df["datetime"] >= cut)]
                for _, r in sub.iterrows():
                    ev.append({"datetime": pd.Timestamp(r["datetime"]).isoformat(), "kind": kind,
                               "detail": fmt.format(r[col])})
            ev.sort(key=lambda e: e["datetime"], reverse=True)
            return ev
