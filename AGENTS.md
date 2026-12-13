# Vigil - entry file

Vigil is an AI maintenance engineer for Pakistani factories (Infinity Hack '26, AI Track). It predicts which machine will fail, guides the technician to the fix in Urdu or English, and writes the work order and alert itself.

This repo is an ICM workspace: each folder has one job, stated in its own `CONTEXT.md`. Read [CONTEXT.md](CONTEXT.md) for how the parts connect.

## Where things live

| Folder | What it holds | Owner |
|---|---|---|
| `_shared/` | contracts and references every side depends on: [prediction-contract.md](_shared/prediction-contract.md), [api-contract.md](_shared/api-contract.md), [design.md](_shared/design.md), [dataset.md](_shared/dataset.md) | agreed by both |
| `data/` | raw dataset (gitignored) and the small demo snapshot | ML |
| `ml/` | failure-prediction model: features, training, `predict()` | ML |
| `agent/` | LLM agent: manual RAG, repair-history search, voice transcription | Ahmad |
| `api/` | FastAPI server: exposes `ml/` and `agent/`, holds work orders and alerts | Ahmad |
| `web/` | Next.js dashboard and chat UI (look: [design.md](_shared/design.md)) | Ahmad |
| `docs/` | handoffs and pitch material for people | both |

## Route by task

| If you are | Go to |
|---|---|
| working on the model | [ml/CONTEXT.md](ml/CONTEXT.md) |
| changing what `predict()` returns | [_shared/prediction-contract.md](_shared/prediction-contract.md), agreed by both first |
| working on answers, RAG, voice | [agent/CONTEXT.md](agent/CONTEXT.md) |
| working on endpoints, work orders, alerts | [api/CONTEXT.md](api/CONTEXT.md) |
| working on the UI | [web/CONTEXT.md](web/CONTEXT.md) |
| changing an endpoint or response shape | [_shared/api-contract.md](_shared/api-contract.md) |
| new to the ML side | [docs/handoff-ml.md](docs/handoff-ml.md) |
| asked for status | the `CONTEXT.md` status line in each folder, and each `check.md` |

## Rules

- Stay inside the folder you own. Cross-folder changes go through `_shared/`.
- One home per fact: link to it, don't copy it.
- Nothing merges to `main` unless its folder's check passes.
- Never commit `data/raw/`, `.env` or API keys. Code freeze: 14 Dec 2026, 5:00 PM.

## Deliberate break from ICM

Module folders are not numbered (`ml/`, not `02_ml/`). Most are Python packages, and Python cannot import a name starting with a digit. The data order is written in [CONTEXT.md](CONTEXT.md) instead.
