# Vigil — Phased ICM Execution Plan (Infinity Hack '26)

> **Rule:** **Complete and pass one stage's gate before starting the next.** Every folder owns one job ([AGENTS.md](../AGENTS.md)), links to contracts in `_shared/` instead of duplicating facts, and proves readiness via its `check.py` / `check.md`.
>
> **Deadlines:** Submission **14 Dec, 4:00 PM** · Code freeze **14 Dec, 5:00 PM** · Commit at least every 3 hours.

---

## 1. ICM File Structure (Stage Ownership Map)

```text
Vigil/
├── AGENTS.md                         # Workspace router & non-negotiable ICM rules
├── CONTEXT.md                        # End-to-end system map
├── README.md                         # Public repo landing page (Stage 6)
├── requirements.txt                  # Root Python dependencies
├── .env                              # Secrets (gitignored; never commit)
│
├── _shared/                          # Stage 0: Cross-folder contracts (single source of truth)
│   ├── prediction-contract.md        # ml -> api/web data shape
│   ├── api-contract.md               # api <-> web/agent HTTP shapes
│   ├── design.md                     # Visual & UX rules for web/
│   └── dataset.md                    # Kaggle download & preprocessing rules
│
├── data/                             # Stage 1: Raw data (gitignored) & demo snapshot
│   ├── CONTEXT.md
│   ├── raw/                          # Full Azure PdM CSVs (never commit)
│   └── sample/                       # 7-day snapshot with red/green mix (committed)
│
├── ml/                               # Stage 1: Predictive model (Level 1 + 2 + 3)
│   ├── CONTEXT.md
│   ├── features.py                   # Shared train/predict feature pipeline
│   ├── train.py                      # Rebuilds artifacts from data/raw/
│   ├── predict.py                    # predict(telemetry, errors, as_of)
│   ├── check.py / check.md           # Contract gate (sample + single-row + unseen ID)
│   ├── artifacts/                    # model.pkl, thresholds.json, metrics.json
│   └── examples/                     # sample_telemetry.csv
│
├── agent/                            # Stage 2: RAG, repair history & Urdu voice (Level 1 + 2)
│   ├── CONTEXT.md
│   ├── manuals/                      # Wilo pump manual PDF + SOURCES.md
│   ├── ingest.py                     # PDF -> chunked vector index (agent/index/)
│   ├── voice.py                      # Groq Whisper transcription (Urdu/Roman Urdu/English)
│   └── check.py / check.md           # Multilingual QA + citation gate
│
├── api/                              # Stage 3: FastAPI + Work Orders + Alerts + Modal (Level 3)
│   ├── CONTEXT.md
│   ├── main.py                       # FastAPI app serving _shared/api-contract.md
│   ├── state.py                      # Cached scoring + live /api/score updates
│   ├── workorders.py                 # Auto & manual work orders (persisted JSON / Volume)
│   ├── alerts.py                     # Telegram Bot notifications on newly-red machines
│   ├── modal_app.py                  # Modal deploy config (vigil-api)
│   └── check.py / check.md           # Endpoint + auto-WO + alert gate
│
├── web/                              # Stage 4: Next.js Dashboard & Tech UI (Level 1-3)
│   ├── CONTEXT.md
│   ├── src/app/                      # /, /machines/[id], /ask, /work-orders, /model
│   ├── src/components/               # Dashboard, Chat, StatusPill, ScorePanel, WakeStatus
│   └── src/lib/                      # API client, CSV parser, types
│
└── docs/                             # Stage 6 & Handoffs: Human-facing docs
    ├── CONTEXT.md
    ├── handoff-ml.md
    ├── handoff-next.md
    └── PLAN.md                       # This staged execution plan
```

---

## 2. Sequential Stage-by-Stage Plan & Gates

### Stage 0 — Contracts & ICM Workspace Setup
- **Status:** `[x] Complete`
- **Scope:** `_shared/` contracts (`prediction-contract.md`, `api-contract.md`, `design.md`, `dataset.md`), `AGENTS.md`, `CONTEXT.md`, `.gitignore`.
- **Gate:** Every folder has a `CONTEXT.md` and `.env` / `data/raw/` are gitignored.

---

### Stage 1 — Failure Prediction Model & Demo Data (`ml/`, `data/sample/`)
- **Status:** `[x] Complete`
- **Rubric Coverage:** Failure prediction quality (**20 marks**), Level 2 "Explains why", Level 3 "Accuracy report".
- **Completed:**
  - Feature pipeline in [ml/features.py](file:///c:/Users/jivot/Documents/Vigil/ml/features.py), time-split training (`Jan–Aug 2015` train, `Sep–Dec 2015` test) in [ml/train.py](file:///c:/Users/jivot/Documents/Vigil/ml/train.py).
  - Inference + plain-English `reasons` + sudden-spike guard in [ml/predict.py](file:///c:/Users/jivot/Documents/Vigil/ml/predict.py).
  - Real `data/sample/` snapshot (Dec 2015 window: 96 green, 4 red) committed.
- **Gate:** `python -m ml.check` writes `pass` to [ml/check.md](file:///c:/Users/jivot/Documents/Vigil/ml/check.md) (100 machines, single-row, unseen machine ID).

---

### Stage 2 — Manual RAG, History Search & Urdu/Voice Agent (`agent/`)
- **Status:** `[x] Complete`
- **Rubric Coverage:** Manual Q&A accuracy (**20 marks**), Urdu/voice handling (**10 marks**), Level 2 "Learns from history".
- **Completed:**
  - Wilo manual ingested (`216` chunks) via [agent/ingest.py](file:///c:/Users/jivot/Documents/Vigil/agent/ingest.py).
  - Dual-provider LLM fallback (`gemini` + `groq`) and Groq Whisper Urdu transcription.
- **Gate:** `python -m agent.check` writes `pass` to [agent/check.md](file:///c:/Users/jivot/Documents/Vigil/agent/check.md) across English, Roman Urdu, and Urdu queries with page citations.

---

### Stage 3 — FastAPI Backend, Auto Work Orders, Telegram Alerts & Cloud Deploy (`api/`)
- **Status:** `[x] Complete`
- **Rubric Coverage:** Automation: work order + alerts (**15 marks**), Level 3 Live deployment.
- **Completed:**
  - FastAPI endpoints + auto work orders + Telegram alerts verified by `python -m api.check` (`pass` in [api/check.md](file:///c:/Users/jivot/Documents/Vigil/api/check.md)).
  - Deployed to Modal (`abdullahiftikharcode--vigil-api-web.us-east.modal.run`) with `scikit-learn==1.8.0` and Telegram secrets (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`).
  - Verified `/api/health` → `{"ok": true, "llm": "gemini", "model_ready": true}` and verified live Telegram delivery.
- **Gate:** `python -m api.check` passes AND live `/api/health` returns `model_ready: true`.

---

### Stage 4 — Frontend Cutover, Responsive QA & Live E2E Testing (`web/`)
- **Status:** `[x] Complete`
- **Rubric Coverage:** Ease of use & live demo (**15 marks**), Health dashboard, Urdu voice UI.
- **Completed:**
  1. **Production Frontend Cutover:** Live at `https://vigil-seven-psi.vercel.app/` pointing to `https://abdullahiftikharcode--vigil-api-web.us-east.modal.run`.
  2. **Favicon & Social Preview:** Replaced default favicon with `LogoMark` (`icon.svg`, `apple-icon`) and added `opengraph-image` + `twitter-image`.
  3. **Voice Hardening & Live Transcription:** Locked speech transcription strictly to English and Urdu (zero Hindi/Devanagari leaks), added `Auto (EN/UR)` / `English` / `اردو` selector, and added live streaming browser transcription in [Chat.tsx](file:///c:/Users/jivot/Documents/Vigil/web/src/components/Chat.tsx).
  4. **Responsive & Build Gate:** `npm run lint`, `npx tsc --noEmit`, and `npm run build` all pass with zero errors.

---

### Stage 5 — Judging Readiness & Warm-Container Hardening (`api/modal_app.py`)
- **Status:** `[x] Complete` *(flip `min_containers=1` in `api/modal_app.py` right before judging)*
- **Completed:**
  1. **Adversarial Smoke Tests on Live URL:** Verified `/api/health` (`model_ready: true`), `https://vigil-seven-psi.vercel.app/` (`200`, `icon.svg`, `opengraph-image`), unseen `en` / `roman_ur` / `ur` manual Q&A with page citations, single-row spiked scoring (`12 -> red 0.8367`), and unseen machine ID (`999 -> green 0.0506`).
  2. **All Folder Checks Passing:** `python -m ml.check`, `python -m agent.check`, `python -m api.check`, and `web/` build all exit `0`.
  3. **Warm Container Note:** `min_containers=0` is kept while idle to save credits; flip to `min_containers=1` and redeploy 10 min before judging (~$0.11/hr), then revert to `0` afterwards.

---

### Stage 6 — Submission Package, Repo Cleanup & Code Freeze (`README.md`, `docs/`)
> **Current Active Stage — Finish before 14 Dec, 4:00 PM (freeze at 5:00 PM).**
- **Status:** `[ ] In Progress`
- **Rubric Coverage:** Code quality, README & architecture (**10 marks**), Business impact & pitch (**10 marks**).
- **Morning planning (14 Dec):** Priority order is (1) README polish already mostly done → (2) write a timed demo runbook → (3) record Clueso/demo footage → (4) 5-slide deck → (5) public repo + form. Keep product code frozen unless a judge-blocking bug appears.
- **Tasks:**
  1. **Finalize [README.md](file:///c:/Users/jivot/Documents/Vigil/README.md):** Architecture diagram, live public links, local setup steps, model evaluation metrics (`ml/artifacts/metrics.json`), and full team member credits/ownership.
  2. **Security Audit:** Run `git status` and `git log` check to guarantee `.env`, `*.key`, and `data/raw/` were never committed.
  3. **Make GitHub Repo Public** (repo owner).
  4. **Record 3-Minute Demo Video:** Show live dashboard -> spiked sensor row -> auto work order + Telegram alert -> Urdu voice Q&A with manual page citations -> `/model` metrics.
  5. **Build 5-Slide Pitch Deck:** `Problem -> Solution -> Demo -> Tech -> Impact`.
  6. **Final Push & Code Freeze:** Push final docs/README before **4:00 PM** submission; zero commits after **5:00 PM**.
- **Gate:** Submission form sent with public GitHub link, live app URL, 3-minute demo video, and 5-slide deck before 4:00 PM.
