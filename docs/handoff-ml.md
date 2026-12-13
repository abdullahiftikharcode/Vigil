# Handoff: the failure-prediction model (ML owner)

Vigil is our Infinity Hack '26 AI Track entry: an AI maintenance engineer for Pakistani factories. You own the **failure-prediction model**. Ahmad owns everything that uses it: the dashboard, the Urdu/English repair agent, work orders and alerts.

We work in parallel. The only thing joining our halves is the **contract in section 3**. If your code honours it, your model drops straight into the app with no glue code. Read sections 3 and 4 before you write anything.

**Deadlines (hard):** submission 14 Dec 4:00 PM, code freeze 14 Dec 5:00 PM. Any commit after the freeze disqualifies the team.

---

## 1. Repo layout: we follow ICM

The repo uses **ICM (Interpretable Context Methodology)**: the folder structure itself documents the project. Every folder has one job and holds a `CONTEXT.md` that says what it reads, what it does, what it writes and how it's checked. That keeps the project easy for people and AI coding assistants (Claude, Cursor, Copilot) to navigate. It also helps at judging, where every member must explain their own part.

The structure is already on `main`. Start by reading `AGENTS.md`, then `ml/CONTEXT.md`. Your part of the tree:

```
vigil/
├── AGENTS.md                      entry file: where everything lives (read first)
├── CONTEXT.md                     the system in one screen
├── _shared/
│   ├── prediction-contract.md     the contract (its one home; section 3 summarises it)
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
│   ├── check.py                   validates predict() against the contract (already written)
│   └── artifacts/                 model.pkl, thresholds.json, metrics.json
├── agent/                         Ahmad: RAG, history search, tools
├── api/                           Ahmad: FastAPI server
└── web/                           Ahmad: Next.js dashboard / UI
```

ICM rules that apply to you:
- **Stay inside `ml/`.** The exceptions are adding your packages to the root `requirements.txt` and filling in `data/sample/`.
- **Keep `ml/CONTEXT.md` short and true:** inputs (exact paths), process, outputs, check. If you change how something works, update it in the same commit.
- **One home per fact.** The contract lives in `_shared/prediction-contract.md`. Link to it instead of copying it, and change it only by agreement with Ahmad.

---

## 2. Data

Full details: [`_shared/dataset.md`](../_shared/dataset.md).

**Dataset:** Microsoft Azure Predictive Maintenance (Kaggle: `arnabbiswas1/microsoft-azure-predictive-maintenance`). Download it into `data/raw/`. Don't use AI4I: the app's "learns from history" feature needs this dataset's error and maintenance logs.

| File | Columns | Who uses it |
|---|---|---|
| `PdM_telemetry.csv` | datetime, machineID, volt, rotate, pressure, vibration (hourly) | you |
| `PdM_errors.csv` | datetime, machineID, errorID (error1–5) | you + Ahmad (history search) |
| `PdM_maint.csv` | datetime, machineID, comp (comp1–4 replaced) | you + Ahmad (history search) |
| `PdM_failures.csv` | datetime, machineID, failure (comp1–4) | you (labels) |
| `PdM_machines.csv` | machineID, model, age | you |

Please finish `_shared/dataset.md` (download steps + any cleaning you do), since you'll know the data best.

---

## 3. The contract: what Ahmad needs from you

The full contract lives in **[`_shared/prediction-contract.md`](../_shared/prediction-contract.md)**. That's its only home, so read it there. In short:

- **`predict(telemetry, errors=None, as_of=None) -> list[dict]`** in `ml/predict.py`: raw sensor rows in, one dict per machine out.
- Each dict has: `failure_prob` (next 24 h), `status` (green/yellow/red), `likely_component`, `component_probs`, 1–3 plain-English `reasons` (this powers "explains why"; the agent translates them to Urdu), and `sensor_snapshot`.
- **Hard requirements:** all feature engineering inside `predict()`; never crash on a single row, missing errors or an unseen machine; loads in seconds and scores 100 machines in under ~2 s with no network; `python ml/train.py` rebuilds `ml/artifacts/`; each artifact under 50 MB.
- **`ml/artifacts/metrics.json`:** precision, recall, F1, ROC-AUC and confusion matrix from a **time-based** split. The dashboard shows it as the Level 3 accuracy report. A random split leaks future data and inflates scores, and judges test on new rows, so honest numbers win.

### 3.1 `data/sample/`: data for the live demo

The deployed app can't download the full Kaggle data. Commit a small snapshot (for example the last 7 days of telemetry, errors, maintenance and failures for all 100 machines, under ~20 MB). Pick a window where at least a few machines come out **red**, so the demo has something to show.

---

## 4. How you prove it works: `ml/check.py` (your folder's check)

ICM says every step ends with a check. Yours is a script, **already written** and on `main`:

```
python ml/check.py                     # synthetic cases
python ml/check.py --data data/sample  # also your real sample, once it exists
```

It runs `predict()` on 100 machines (with and without errors), on a **single new row**, and on an **unseen machine ID**. It validates every result against the contract and times the run. It writes `ml/check.md`, first line `pass` or `fail: <reason>`. The stub `predict()` passes it today, and your real one must too.

**Before you merge to `main`, `ml/check.md` must say `pass`.** If you find a case it misses, add it to `check.py`.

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
- [ ] `predict()` output matches `_shared/prediction-contract.md` exactly
- [ ] `metrics.json` holds honest, time-split precision / recall / F1
- [ ] `data/sample/` is committed, under ~20 MB, with some red machines
- [ ] `ml/CONTEXT.md` and `_shared/dataset.md` describe what you actually built
- [ ] Every commit is merged to `main` before **14 Dec, 5:00 PM**
- [ ] You can explain your model to the judges: features, label, split, metrics
