# Handoff: the failure-prediction model (ML owner)

Vigil is our Infinity Hack '26 AI Track entry: an AI maintenance engineer for Pakistani factories. You own the **failure-prediction model**. Ahmad owns everything that uses it: the dashboard, the Urdu/English repair agent, work orders and alerts.

We work in parallel. The only thing joining our halves is the **contract in section 3**. If your code honours it, your model drops straight into the app with no glue code. Read sections 3 and 4 before you write anything.

**Deadlines (hard):** submission 14 Dec 4:00 PM, code freeze 14 Dec 5:00 PM. Any commit after the freeze disqualifies the team.

---

## 1. Repo layout: we follow ICM

The repo uses **ICM (Interpretable Context Methodology)**: the folder structure itself documents the project. Every folder has one job and holds a `CONTEXT.md` that says what it reads, what it does, what it writes and how it's checked. That keeps the project easy for people and AI coding assistants (Claude, Cursor, Copilot) to navigate. It also helps at judging, where every member must explain their own part.

The structure is being set up now, so pull `main` before you start. Your part of the tree:

```
vigil/
├── AGENTS.md                      entry file: where everything lives (read first)
├── CONTEXT.md                     the system in one screen
├── _shared/
│   ├── prediction-contract.md     the contract in section 3 (its one permanent home)
│   └── dataset.md                 dataset files, columns, how to download
├── data/
│   ├── CONTEXT.md
│   ├── raw/                       full Kaggle CSVs (gitignored, never committed)
│   └── sample/                    small committed snapshot for the live demo (you provide)
├── ml/                            ← YOURS
│   ├── CONTEXT.md                 your folder's contract (you keep it current)
│   ├── features.py                raw rows → features (shared by train and predict)
│   ├── train.py                   rebuilds the model from data/raw
│   ├── predict.py                 the function the app calls
│   ├── check.py                   validates predict() against the contract
│   ├── artifacts/                 model.pkl, thresholds.json, metrics.json
│   └── examples/                  sample_telemetry.csv + expected_output.json
├── agent/                         Ahmad: RAG, history search, tools
└── app/                           Ahmad: dashboard / UI
```

ICM rules that apply to you:
- **Stay inside `ml/`.** The exceptions are adding your packages to the root `requirements.txt` and filling in `data/sample/`.
- **Keep `ml/CONTEXT.md` short and true:** inputs (exact paths), process, outputs, check. If you change how something works, update it in the same commit.
- **One home per fact.** The contract lives in `_shared/prediction-contract.md`. Link to it instead of copying it, and change it only by agreement with Ahmad.

---

## 2. Data

**Dataset:** Microsoft Azure Predictive Maintenance (Kaggle: `arnabbiswas1/microsoft-azure-predictive-maintenance`). Download it into `data/raw/`. Don't use AI4I: the app's "learns from history" feature needs this dataset's error and maintenance logs.

| File | Columns | Who uses it |
|---|---|---|
| `PdM_telemetry.csv` | datetime, machineID, volt, rotate, pressure, vibration (hourly) | you |
| `PdM_errors.csv` | datetime, machineID, errorID (error1–5) | you + Ahmad (history search) |
| `PdM_maint.csv` | datetime, machineID, comp (comp1–4 replaced) | you + Ahmad (history search) |
| `PdM_failures.csv` | datetime, machineID, failure (comp1–4) | you (labels) |
| `PdM_machines.csv` | machineID, model, age | you |

Please write `_shared/dataset.md` (download steps + any cleaning you do), since you'll know the data best.

---

## 3. The contract: what Ahmad needs from you

### 3.1 The function

```python
# ml/predict.py
def predict(telemetry: pd.DataFrame,
            errors: pd.DataFrame | None = None,
            as_of: pd.Timestamp | None = None) -> list[dict]:
    ...
```

- **`telemetry`:** raw rows with the same columns as `PdM_telemetry.csv`. Usually the app passes the last 48 h for every machine. Judges will also type in **brand-new rows**, possibly just one row for one machine.
- **`errors`:** raw rows like `PdM_errors.csv`, for the same window. Can be `None`.
- **`as_of`:** the time to score at. Default: the latest timestamp in `telemetry`.
- **Returns:** one dict per machine found in `telemetry`.

### 3.2 Each returned dict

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

| Field | Rule |
|---|---|
| `failure_prob` | probability the machine fails in the **next 24 h**, 0–1 |
| `status` | `"green"` / `"yellow"` / `"red"`, from cut-offs in `ml/artifacts/thresholds.json`, chosen by you |
| `likely_component` | `"comp1"`–`"comp4"`, or `null` when status is green |
| `component_probs` | optional but valuable (the work order uses it) |
| `reasons` | 1–3 items, most important first, **plain English a technician understands**. This powers "explains why" (Level 2). The agent translates it to Urdu, so keep the wording simple. Use SHAP or simple trend comparisons, whichever is faster. |
| `sensor_snapshot` | the latest reading per sensor, shown on the dashboard |

### 3.3 Hard requirements (the app breaks without these)

1. **Raw rows in, answer out.** All feature engineering happens inside `predict()` (via `features.py`), never only in a notebook. The judges' new rows go straight in.
2. **Never crash on odd input.** A single row, a machine with little history, missing `errors`, or an unseen machine ID should still return a sensible dict. Fill rolling stats with what's available, or give a low-confidence `"yellow"`.
3. **Fast and self-contained.** `from ml.predict import predict` loads the model from `ml/artifacts/` in a few seconds and scores 100 machines in under ~2 s. No API keys and no network calls.
4. **Reproducible.** `python ml/train.py` rebuilds everything in `ml/artifacts/` from `data/raw/`.
5. **Small enough for git.** Each artifact must be under 50 MB. The GitHub limit is 100 MB, and we deploy to Hugging Face Spaces.

### 3.4 `ml/artifacts/metrics.json`: the accuracy report (Level 3 marks)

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

The dashboard shows this file directly. **Use a time-based split**, not a random one. A random split leaks future data and inflates the scores, and judges will test on new rows, so honest numbers win.

### 3.5 `data/sample/`: data for the live demo

The deployed app can't download the full Kaggle data. Commit a small snapshot (for example the last 7 days of telemetry, errors, maintenance and failures for all 100 machines, under ~20 MB). Pick a window where at least a few machines come out **red**, so the demo has something to show.

---

## 4. How you prove it works: `ml/check.py` (your folder's check)

ICM says every step ends with a check. Yours is a script:

```
python ml/check.py
```

It must:
1. Run `predict()` on `ml/examples/sample_telemetry.csv`.
2. Validate every returned dict against section 3.2: fields, types, allowed values.
3. Also run it on a **single-row** input and an **unseen machine ID**. Both must return valid dicts.
4. Write `ml/check.md` with a first line of `pass` or `fail: <reason>`.

**Before you merge to `main`, `ml/check.md` must say `pass`.** Ahmad will run the same check before integrating.

---

## 5. What you can assume from Ahmad

- A **stub `ml/predict.py`** already on `main` that returns fake data in exactly this format. The app is built against it, so you replace the stub's body and keep the signature.
- Ahmad **won't edit anything in `ml/`**. If he needs a change, it goes through the contract.
- The agent handles the Urdu translation, work orders, alerts and history search. You only produce English `reasons`.
- Contract changes (a new field, a renamed key) get agreed on chat first, then updated in `_shared/prediction-contract.md` in the same PR.

---

## 6. Git workflow

1. Accept the GitHub collaborator invite, then `git clone https://github.com/abdullahiftikharcode/Vigil.git`.
2. `git checkout -b ml`, and work only on this branch.
3. Commit small and often, under **your own** GitHub account.
4. **Merge to `main` with a PR at least every 3 hours** (a hackathon rule), and only when `ml/check.md` says `pass`.
5. Never commit `data/raw/`, `.env`, or any API key. Both are in `.gitignore`.

---

## 7. Milestones

| By | Deliverable | Merged to `main` |
|---|---|---|
| **13 Dec, 11:30 PM** | Data loaded, 24 h label built, baseline model (e.g. Random Forest), real `predict()` matching the contract, `check.py` passing | ✅ |
| **14 Dec, 4:00 AM** | Tuned XGBoost, component prediction, `reasons`, `metrics.json`, `thresholds.json` | ✅ |
| **14 Dec, 9:00 AM** | `data/sample/` committed, ML frozen, edge cases hardened | ✅ |
| **14 Dec, 9 AM–3 PM** | Help test the full app with new sensor rows. Write the ML section of the README (approach, features, metrics) | ✅ |

After 9 AM, only bug fixes go into `ml/`.

---

## 8. Definition of done (all must be true)

- [ ] `python ml/train.py` rebuilds every file in `ml/artifacts/` from `data/raw/`
- [ ] `python ml/check.py` writes `pass` (including the single-row and unseen-machine cases)
- [ ] `predict()` output matches section 3.2 exactly
- [ ] `metrics.json` holds honest, time-split precision / recall / F1
- [ ] `data/sample/` is committed, under ~20 MB, with some red machines
- [ ] `ml/CONTEXT.md` and `_shared/dataset.md` describe what you actually built
- [ ] Every commit is merged to `main` before **14 Dec, 5:00 PM**
- [ ] You can explain your model to the judges: features, label, split, metrics
