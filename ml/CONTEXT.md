# `ml/` — Failure Prediction Model

## Inputs
- `data/raw/PdM_telemetry.csv`, `PdM_errors.csv`, `PdM_failures.csv`, `PdM_machines.csv` (for training)
- Raw `telemetry` (`pd.DataFrame`) and optional `errors` (`pd.DataFrame | None`) passed to `predict()`

## Process
- `features.py`: builds rolling 24h/48h sensor statistics (mean, std, min, max, trend/change %) and 24h/48h error counts per machine. Handles single-row inputs, missing `errors`, and unseen `machineID`s gracefully.
- `train.py`: builds 24h-ahead failure labels (binary + component), performs a time-based split (Jan–Aug 2015 train, Sep–Dec 2015 test), trains the failure & component models, and saves artifacts.
- `predict.py`: loads `ml/artifacts/` and returns one dict per machine matching `_shared/prediction-contract.md` (with `failure_prob`, `status`, `likely_component`, `component_probs`, plain-English `reasons`, and `sensor_snapshot`).

## Outputs
- `ml/artifacts/model.pkl`: trained binary failure model + component classifier + feature metadata
- `ml/artifacts/thresholds.json`: `yellow` and `red` probability cut-offs
- `ml/artifacts/metrics.json`: honest time-split precision, recall, F1, ROC-AUC, confusion matrix, and per-component metrics

## Check
- Run `python ml/check.py` — validates `predict()` on `ml/examples/sample_telemetry.csv`, a single-row input, and an unseen machine ID, writing `pass` or `fail: <reason>` to `ml/check.md`.
