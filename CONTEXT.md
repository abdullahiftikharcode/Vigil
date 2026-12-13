# Vigil - the system in one screen

The flow: sensor rows are scored by the model, the dashboard shows each machine's risk, and the agent turns a technician's question plus that risk into a fix, a work order and an alert.

```
data/ ──► ml/predict() ──► api/ (FastAPI) ──► web/ dashboard (🟢🟡🔴, reasons, metrics)
                │
                ▼
technician (Urdu/English, voice/text) ──► web/ ──► api/ ──► agent/ ──┬─ manual search (PDF → chunks → vector DB)
                                                                    ├─ repair-history search (data: errors + maint)
                                                                    └─ tools: work order · alert
                                                                    ──► answer + page ref + work order + alert
```

| Folder | Job | Reads | Writes |
|---|---|---|---|
| `data/` | hold the dataset | Kaggle download | `raw/`, `sample/` |
| `ml/` | score machines for failure | `data/`, [contract](_shared/prediction-contract.md) | `predict()`, `artifacts/` |
| `agent/` | answer, search, transcribe | Machine dict, manuals, history | `ChatAnswer`, work-order steps |
| `api/` | serve over HTTP, keep state | `ml`, `agent`, `data/` | the [API](_shared/api-contract.md), work orders, alerts |
| `web/` | show and talk | the API | the UI |

Seams: [prediction-contract.md](_shared/prediction-contract.md) (ml → everyone) and [api-contract.md](_shared/api-contract.md) (api ↔ web, api → agent). Each folder's own `CONTEXT.md` holds its inputs, process, outputs and check.
