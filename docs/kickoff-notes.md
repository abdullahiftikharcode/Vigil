# Vigil — Kickoff Planning Notes (13 Dec)

Scope for Infinity Hack '26 (AI Track):
- Predict which machine fails next (~24h), with plain-English reasons
- Guide technicians in Urdu / Roman Urdu / English with manual page citations
- Auto-open work orders and alert supervisors (Telegram first)

ICM shape (one job per folder):
- `ml/` predict · `agent/` answer · `api/` serve · `web/` show · `data/` hold · `_shared/` contracts

Tonight: stand up contracts + stub `predict()`, then ML handoff can train against the Azure PdM dataset.

## Contract seams to lock before coding further
- `_shared/prediction-contract.md` — shape of `predict()` for api/web/agent
- `_shared/dataset.md` — Kaggle Azure PdM download + sample snapshot rules
- Each folder gets a `CONTEXT.md` (inputs / process / outputs / check)

Next up: ML handoff spec, then real feature pipeline + artifacts on `ml/`.
