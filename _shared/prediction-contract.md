# Prediction contract - what `predict()` takes and returns

The one seam between the ML half (`ml/`) and the app half (`agent/`, `api/`, `web/`). Change it only when both owners agree, and update this file in the same PR as the code. `python ml/check.py` enforces it.

## The function

```python
# ml/predict.py
def predict(telemetry: pd.DataFrame,
            errors: pd.DataFrame | None = None,
            as_of: pd.Timestamp | None = None) -> list[dict]:
```

- `telemetry`: raw rows shaped like `PdM_telemetry.csv` (`datetime, machineID, volt, rotate, pressure, vibration`). Usually the last 48 h for every machine; judges may also send a single brand-new row.
- `errors`: raw rows shaped like `PdM_errors.csv` (`datetime, machineID, errorID`), same window. May be `None`.
- `as_of`: time to score at. Default: latest timestamp in `telemetry`.
- Returns one dict per machine present in `telemetry`, sorted by `failure_prob`, highest first.

## Each returned dict

```json
{
  "machine_id": 4,
  "as_of": "2015-12-01T06:00:00",
  "failure_prob": 0.82,
  "status": "red",
  "likely_component": "comp2",
  "component_probs": {"comp1": 0.05, "comp2": 0.71, "comp3": 0.04, "comp4": 0.02},
  "reasons": [
    {"feature": "vibration", "change_pct": 40.0,
     "text": "Vibration up 40% compared with its 24-hour average"},
    {"feature": "error_count_48h", "change_pct": null,
     "text": "3 error4 events in the last 48 hours"}
  ],
  "sensor_snapshot": {"volt": 171.2, "rotate": 402.5, "pressure": 101.3, "vibration": 52.8}
}
```

| Field | Type | Rule |
|---|---|---|
| `machine_id` | int | from `machineID` |
| `as_of` | str | ISO 8601 timestamp the score is for |
| `failure_prob` | float 0–1 | probability of failure in the **next 24 h** |
| `status` | str | `green` / `yellow` / `red`, from cut-offs in `ml/artifacts/thresholds.json` |
| `likely_component` | str or null | `comp1`–`comp4`; `null` when green |
| `component_probs` | dict or null | optional; keys `comp1`–`comp4`, values 0–1 |
| `reasons` | list, 1–3 items | most important first; `text` is plain English a technician understands (the agent translates it to Urdu) |
| `sensor_snapshot` | dict | latest `volt`, `rotate`, `pressure`, `vibration` |

## Hard requirements

1. **Raw rows in, answer out.** All feature engineering happens inside `predict()`, never only in a notebook.
2. **Never crash on odd input.** A single row, short history, `errors=None` or an unseen machine ID still returns a valid dict (low-confidence `yellow` is fine).
3. **Fast and offline.** Import loads from `ml/artifacts/` in seconds; 100 machines score in under ~2 s; no network, no API keys.
4. **Reproducible.** `python ml/train.py` rebuilds every file in `ml/artifacts/` from `data/raw/`.
5. **Small.** Each artifact under 50 MB.

## `ml/artifacts/metrics.json`

Shown on the dashboard as the accuracy report. Time-based split only.

```json
{
  "label": "failure within next 24h",
  "split": "time-based: train Jan–Aug 2015, test Sep–Dec 2015",
  "threshold_red": 0.6,
  "threshold_yellow": 0.3,
  "precision": 0.0, "recall": 0.0, "f1": 0.0, "roc_auc": 0.0,
  "confusion_matrix": [[0, 0], [0, 0]],
  "per_component": {"comp1": {"precision": 0.0, "recall": 0.0, "f1": 0.0}}
}
```
