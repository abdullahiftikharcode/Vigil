# api - serve the model and the agent over HTTP

One job: a FastAPI server that exposes `ml.predict` and `agent` to the frontend, holds the current machine state, the work orders and the alerts.

status: built against the contract; `check.md` has the latest result. Agent calls are lazy (503 if `agent` is missing).

## Inputs
- Reference: `_shared/api-contract.md` (the endpoints and shapes it must serve)
- Reference: `_shared/prediction-contract.md` (Machine objects)
- Working: `data/sample/*.csv` when present, else synthetic telemetry generated at startup

Do NOT load: `ml/` internals or `agent/` internals; call their entry points only.

## Process
1. Run `uvicorn api.main:app --reload` from the repo root (container: `api/Dockerfile`, port 7860).
2. Data: `data/sample/*.csv` if present, else synthetic (reported as `source`). Scores come from `ml.predict.predict` over the last 48 h, cached, re-scored on `/api/score`.
3. A machine newly turning red creates a work order and a Telegram alert (once per red episode).

Env: `GEMINI_API_KEY`/`GOOGLE_API_KEY`, `GROQ_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `ALLOWED_ORIGINS`.

## Outputs
- `api/main.py`, `state.py`, `workorders.py` (persists to gitignored `api/data/work_orders.json`), `alerts.py`, `roster.json`, `Dockerfile`, `requirements.txt`; keys read from `.env` (never committed)

## Check
Run `python api/check.py`: calls every endpoint in the contract with FastAPI's TestClient and validates the shapes. Writes `api/check.md`, first line `pass` or `fail: <why>`.

## Deploy (Modal)
- `modal deploy api/modal_app.py` from the repo root (on Windows set `PYTHONUTF8=1`). Secrets (GEMINI_API_KEY, GEMINI_MODEL, GROQ_API_KEY) are read from `.env` at deploy time. Scales to zero: one container at most, shut down after 5 idle minutes (`scaledown_window=300`); a wake takes roughly 25-35 s and preloads the manual index. The web app shows a getting-ready state and pings `/api/health` every 4 min while a tab is visible. Work orders persist on Volume `vigil-data` (committed every 5 s).
- For judging, set `min_containers=1` and redeploy so judges never wait (about $0.11/hour); set it back to 0 afterwards.
- Credits (13 Dec): this workspace has used about $29 of its $30 monthly Modal credit, mostly older non-Vigil apps; Vigil itself cost about $0.04. A fresh Modal account needs a card. Open item for whoever takes over: decide where the backend lives (move it to another workspace, add a card, or another host), then redeploy and point Vercel's `NEXT_PUBLIC_API_URL` at the new URL.
- Live URL: https://abdullahiftikharcode--vigil-api-web.us-east.modal.run
- Frontend: `NEXT_PUBLIC_API_URL` (Vercel production) points at it; redeploy with `cd web && npx vercel deploy --prod --yes`.
