# api - serve the model and the agent over HTTP

One job: a FastAPI server that exposes `ml.predict` and `agent` to the frontend, holds the current machine state, the work orders and the alerts.

status: not started

## Inputs
- Reference: `_shared/api-contract.md` (the endpoints and shapes it must serve)
- Reference: `_shared/prediction-contract.md` (Machine objects)
- Working: `data/sample/*.csv` when present, else synthetic telemetry generated at startup

Do NOT load: `ml/` internals or `agent/` internals; call their entry points only.

## Process
1. Run `uvicorn api.main:app --reload` from the repo root.

## Outputs
- `api/main.py` and helpers; keys read from `.env` (never committed)

## Check
Run `python api/check.py`: calls every endpoint in the contract with FastAPI's TestClient and validates the shapes. Writes `api/check.md`, first line `pass` or `fail: <why>`.
