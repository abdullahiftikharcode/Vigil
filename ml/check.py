"""Check that predict() honours _shared/prediction-contract.md.

Run from the repo root:  python ml/check.py [--data data/sample]
Writes ml/check.md, first line `pass` or `fail: <why>`.
"""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from ml.predict import predict  # noqa: E402

SENSORS = ["volt", "rotate", "pressure", "vibration"]
COMPONENTS = {"comp1", "comp2", "comp3", "comp4"}
STATUSES = {"green", "yellow", "red"}


def synthetic_telemetry(machines: int = 100, hours: int = 48) -> pd.DataFrame:
    rng = np.random.default_rng(0)
    times = pd.date_range("2015-12-01", periods=hours, freq="h")
    frames = []
    for m in range(1, machines + 1):
        df = pd.DataFrame({
            "datetime": times,
            "machineID": m,
            "volt": rng.normal(170, 10, hours),
            "rotate": rng.normal(450, 40, hours),
            "pressure": rng.normal(100, 8, hours),
            "vibration": rng.normal(40, 4, hours),
        })
        if m % 10 == 0:  # some machines drift, so not everything is green
            df.loc[df.index[-6:], "vibration"] *= 1.6
        frames.append(df)
    return pd.concat(frames, ignore_index=True)


def validate(result: dict) -> list[str]:
    problems = []
    def need(key, types):
        if key not in result:
            problems.append(f"missing `{key}`")
            return False
        if not isinstance(result[key], types):
            problems.append(f"`{key}` is {type(result[key]).__name__}")
            return False
        return True

    need("machine_id", int)
    if need("as_of", str):
        try:
            pd.Timestamp(result["as_of"])
        except ValueError:
            problems.append("`as_of` is not ISO 8601")
    if need("failure_prob", float) and not 0 <= result["failure_prob"] <= 1:
        problems.append("`failure_prob` outside 0-1")
    if need("status", str) and result["status"] not in STATUSES:
        problems.append(f"`status` is {result['status']!r}")
    comp = result.get("likely_component", "missing")
    if comp is not None and comp not in COMPONENTS:
        problems.append(f"`likely_component` is {comp!r}")
    if result.get("status") == "green" and comp is not None:
        problems.append("`likely_component` must be null when green")
    probs = result.get("component_probs")
    if probs is not None and (set(probs) != COMPONENTS or not all(0 <= v <= 1 for v in probs.values())):
        problems.append("`component_probs` needs keys comp1-comp4 with values 0-1")
    if need("reasons", list):
        if not 1 <= len(result["reasons"]) <= 3:
            problems.append("`reasons` must have 1-3 items")
        for r in result["reasons"]:
            if not isinstance(r, dict) or not {"feature", "change_pct", "text"} <= set(r) or not r["text"]:
                problems.append("each reason needs `feature`, `change_pct`, non-empty `text`")
                break
    if need("sensor_snapshot", dict) and set(result["sensor_snapshot"]) != set(SENSORS):
        problems.append("`sensor_snapshot` needs volt, rotate, pressure, vibration")
    return problems


def run_case(name: str, telemetry: pd.DataFrame, errors: pd.DataFrame | None, expect: int) -> list[str]:
    try:
        start = time.perf_counter()
        out = predict(telemetry, errors)
        took = time.perf_counter() - start
    except Exception as e:  # the contract says never crash
        return [f"{name}: crashed with {type(e).__name__}: {e}"]
    problems = []
    if not isinstance(out, list) or len(out) != expect:
        return [f"{name}: expected a list of {expect} results"]
    if expect >= 100 and took > 2:
        problems.append(f"{name}: took {took:.1f}s for {expect} machines (limit ~2s)")
    probs = [r.get("failure_prob", 0) for r in out]
    if probs != sorted(probs, reverse=True):
        problems.append(f"{name}: results not sorted by failure_prob, highest first")
    for r in out:
        problems += [f"{name}, machine {r.get('machine_id')}: {p}" for p in validate(r)]
    return problems


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", help="folder with PdM_telemetry.csv and PdM_errors.csv, e.g. data/sample")
    args = parser.parse_args()

    tele = synthetic_telemetry()
    errs = pd.DataFrame({"datetime": [tele["datetime"].max()] * 3,
                         "machineID": [10, 10, 20], "errorID": ["error4", "error4", "error1"]})
    single = tele[tele["machineID"] == 1].tail(1)
    unseen = single.assign(machineID=999)

    problems = run_case("100 machines, 48h", tele, errs, 100)
    problems += run_case("100 machines, no errors", tele, None, 100)
    problems += run_case("single new row", single, None, 1)
    problems += run_case("unseen machine ID", unseen, None, 1)

    if args.data:
        folder = ROOT / args.data
        real_tele = pd.read_csv(folder / "PdM_telemetry.csv")
        real_errs = pd.read_csv(folder / "PdM_errors.csv")
        problems += run_case(f"{args.data}", real_tele, real_errs, real_tele["machineID"].nunique())

    verdict = "pass" if not problems else f"fail: {problems[0]}"
    body = "\n".join(f"- {p}" for p in problems) or "- all cases valid"
    (ROOT / "ml" / "check.md").write_text(f"{verdict}\n\n{body}\n", encoding="utf-8")
    print(verdict)
    sys.exit(0 if not problems else 1)


if __name__ == "__main__":
    main()
