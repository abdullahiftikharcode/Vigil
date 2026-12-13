# Vigil - the system in one screen

The flow: sensor rows are scored by the model, the dashboard shows each machine's risk, and the agent turns a technician's question plus that risk into a fix, a work order and an alert.

```
data/ ──► ml/predict() ──► app/ dashboard (🟢🟡🔴, reasons, metrics)
                │
                ▼
technician (Urdu/English, voice/text) ──► agent/ ──┬─ manual search (PDF → chunks → vector DB)
                                                   ├─ repair-history search (data: errors + maint)
                                                   └─ tools: work order · alert
                                                   ──► answer + page ref + work order + alert
```

| Folder | Job | Reads | Writes |
|---|---|---|---|
| `data/` | hold the dataset | Kaggle download | `raw/`, `sample/` |
| `ml/` | score machines for failure | `data/`, [contract](_shared/prediction-contract.md) | `predict()`, `artifacts/` |
| `agent/` | answer, search, act | `predict()` output, manuals, `data/` logs | answers, work orders, alerts |
| `app/` | show and talk | `predict()`, `agent/` | the UI |

The single seam between the ML and app halves is [_shared/prediction-contract.md](_shared/prediction-contract.md). Each folder's own `CONTEXT.md` holds its inputs, process, outputs and check.
