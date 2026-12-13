# ml - score machines for failure

One job: turn raw sensor and error rows into a 24-hour failure risk per machine, through `predict()`.

status: stub; `predict.py` returns contract-shaped heuristic output until the real model lands

## Inputs
- Working: `data/raw/*.csv` (training), `data/sample/*.csv` (demo)
- Reference: `_shared/prediction-contract.md` (what `predict()` must return)
- Reference: `_shared/dataset.md` (files and columns)

Do NOT load: `agent/`, `api/`, `web/`. They consume `predict()` and never shape it.

## Process
1. Run `python ml/train.py` (planned): reads `data/raw/`, builds features with `ml/features.py`, trains, writes `ml/artifacts/`.
2. `ml/predict.py` loads `ml/artifacts/` and implements the contract.

## Outputs
- `ml/predict.py`: `predict()` per the contract
- `ml/artifacts/model.pkl`, `thresholds.json`, `metrics.json`

## Check
Run `python ml/check.py` (add `--data data/sample` once the sample exists). It validates `predict()` against the contract, including a single new row and an unseen machine ID, and writes `ml/check.md`, first line `pass` or `fail: <why>`. Nothing merges to `main` unless it says `pass`.
