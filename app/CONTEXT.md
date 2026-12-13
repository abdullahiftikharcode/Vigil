# app - show and talk

One job: the UI. A dashboard of every machine as green, yellow or red with its reasons and the model's accuracy report, plus a chat where the technician talks to the agent.

status: not started

## Inputs
- Working: `ml.predict.predict()` output; `agent/` answers, work orders and alerts
- Reference: `ml/artifacts/metrics.json` (accuracy report)
- Reference: `data/sample/` (the demo's data)

Do NOT load: `ml/` internals beyond `predict()` and `metrics.json`.

## Process
1. Load telemetry, call `predict()`, render the machine grid.
2. Let a user paste or upload new sensor rows and re-score them (judges' live test).
3. Chat panel routes to `agent/`; work orders show in a list.

## Outputs
- the running app, deployed at a public link

## Check
A person opens the deployed link, enters a new sensor row and an Urdu question, and gets a status change and a correct answer.
