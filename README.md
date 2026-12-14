<p align="center">
  <img src="docs/assets/vigil-banner.jpg" alt="Vigil — AI Maintenance Engineer for Pakistani Factories" width="680">
</p>

# Vigil

**Vigil is the AI maintenance engineer for Pakistani factories that predicts failures 24 hours ahead, guides repairs in Urdu or English, and automates work orders and alerts.**

<p align="center">
  <a href="https://vigil-factory.vercel.app/"><img src="https://img.shields.io/badge/Live_App-vigil-A7F374?style=flat&labelColor=1F201C" alt="Live App"></a>
  <a href="https://abdullahiftikharcode--vigil-api-web.us-east.modal.run/api/health"><img src="https://img.shields.io/badge/API-Modal_FastAPI-CEE3FF?style=flat&labelColor=1F201C" alt="Live API"></a>
  <a href="https://vimeo.com/1255080591"><img src="https://img.shields.io/badge/Demo_Video-Vimeo-1AB7EA?style=flat&labelColor=1F201C" alt="Demo Video on Vimeo"></a>
  <a href="ml/artifacts/metrics.json"><img src="https://img.shields.io/badge/Test_F1-0.974-0E9F6E?style=flat&labelColor=1F201C" alt="Test F1 0.974"></a>
  <a href="docs/PLAN.md"><img src="https://img.shields.io/badge/Architecture-ICM-1F201C?style=flat" alt="ICM Architecture"></a>
  <img src="https://img.shields.io/badge/Infinity_Hack_'26-AI_Track-F97316?style=flat&labelColor=1F201C" alt="Infinity Hack 26 AI Track">
</p>

Built for **The Infinity Hack '26 (AI Track)**, Vigil replaces paper registers, unread 500-page English manuals, and reactive breakdowns with a live health dashboard, a page-cited RAG technician assistant, and zero-touch supervisor alerts via Telegram and WhatsApp.

> [!NOTE]
> **Live Demo:** Open **[vigil-factory.vercel.app](https://vigil-factory.vercel.app/)** (first backend wake after 5 idle minutes takes ~25 s on Modal free tier while preloading the manual index; the dashboard shows a live wake status indicator).
>
> **3-minute demo video:** [Vimeo](https://vimeo.com/1255080591) · [Google Drive](https://drive.google.com/file/d/1ghKa_l541vilvcoJImWkOp2Vk7TSKquo/view?usp=sharing) · Pitch deck: [`docs/Vigil-pitch-deck.pdf`](docs/Vigil-pitch-deck.pdf)

---

## Screenshots

Captured at **1920×1080** from the live app ([vigil-factory.vercel.app](https://vigil-factory.vercel.app/)) against the Modal API — same sample fleet scoring, open work orders, and a completed Urdu Ask turn with manual citations.

<p align="center">
  <img src="docs/assets/screenshots/01-dashboard.png" alt="Vigil dashboard — 100 machines, risk filter, KPI cards" width="900">
</p>
<p align="center"><em>Dashboard — fleet health, Risk / Watch / OK filters, live KPI strip</em></p>

<p align="center">
  <img src="docs/assets/screenshots/02-machine-detail.png" alt="Machine detail — risk reasons, component probabilities, sensors, history" width="900">
</p>
<p align="center"><em>Machine detail — plain-English reasons, component likelihood, sensors, 90-day history</em></p>

<p align="center">
  <img src="docs/assets/screenshots/03-ask.png" alt="Ask Vigil — Urdu / English technician chat with voice" width="900">
</p>
<p align="center"><em>Ask Vigil — Urdu / Roman Urdu / English Q&amp;A with mic and suggested prompts</em></p>

<p align="center">
  <img src="docs/assets/screenshots/04-work-orders.png" alt="Work orders page" width="900">
</p>
<p align="center"><em>Work orders — auto-created from risk predictions and manual repair steps</em></p>

<p align="center">
  <img src="docs/assets/screenshots/05-settings.png" alt="System settings — thresholds, roster, Telegram and WhatsApp" width="900">
</p>
<p align="center"><em>Settings — risk cut-offs, baselines, technician roster, Telegram &amp; WhatsApp (WAHA)</em></p>

<p align="center">
  <img src="docs/assets/screenshots/06-model.png" alt="Model accuracy — F1, ROC-AUC, confusion matrix" width="900">
</p>
<p align="center"><em>Model — time-based holdout metrics, confusion matrix, per-component F1</em></p>

<p align="center">
  <img src="docs/assets/screenshots/07-telegram-alerts.jpg" alt="Telegram alerts from the Vigil bot: machine, failure probability, likely component, top reason and work order number" width="340">
</p>
<p align="center"><em>Telegram alerts: when a machine turns Risk, the supervisor's phone gets the machine, 24h failure probability, likely part, top reason and the new work order</em></p>

---

## How It Works

```text
Sensor telemetry (48h / live CSV) ──► ml/predict() ──► Risk / Watch / OK + Plain-English Reasons
                                           │
                                           ▼
Floor technician (Urdu / English mic) ─► agent/ ──┬─ Manual RAG (Wilo + uploaded PDFs, page citations)
                                                  ├─ 90-day Repair & Error History Search
                                                  └─ Auto Work Order + Telegram / WhatsApp (WAHA)
```

| Capability | What Vigil Ships |
|---|---|
| **24h Failure & Component Prediction** | Dual `HistGradientBoostingClassifier` trained on the **Microsoft Azure Predictive Maintenance** main dataset (`876,100` hourly rows, `100` machines, [dataset details](_shared/dataset.md)) with time-based split (`F1: 0.974`, `ROC-AUC: 0.9998`), live CSV upload/paste, and single-row anomaly guard ([`ml/predict.py`](ml/predict.py)). |
| **Page-Cited Manual Q&A (RAG) + PDF Upload** | Pre-indexes the 55-page Wilo pump manual (`216` chunks) using `PyMuPDF` and `paraphrase-multilingual-MiniLM-L12-v2`, and lets users upload custom machine PDFs (up to 20 MB) in `/settings` persisted across wakes ([`agent/ingest.py`](agent/ingest.py)). |
| **Urdu, Roman Urdu & English Voice + History** | Live streaming browser transcription + Groq Whisper (`whisper-large-v3-turbo` + `whisper-large-v3` Urdu pass) locked to English and Urdu script, plus a searchable chat history modal in `/ask` ([`agent/core.py`](agent/core.py), [`Chat.tsx`](web/src/components/Chat.tsx)). |
| **Dual LLM Resilience** | Automatic fallback between Google Gemini and Groq so rate limits never stall a floor technician ([`agent/llm.py`](agent/llm.py)). |
| **Auto Work Orders & Multi-Recipient Alerts** | Opens prioritized work orders on newly-red machines (with `Mark done` / `Reopen` tracking), rotates technician assignments, and alerts multiple recipients via **Telegram Bot API** and Modal-hosted **WhatsApp ([WAHA](https://waha.devlike.pro/))** with in-app QR pairing ([`api/alerts.py`](api/alerts.py), [`api/waha_modal.py`](api/waha_modal.py)). |
| **Live Runtime Settings (`/settings`)** | Tune Watch/Risk probability cut-offs, sudden-spike sensitivity, sensor baselines, technician roster, masked Telegram/WAHA tokens, WhatsApp QR linking, and PDF manuals with instant fleet re-scoring ([`api/config.py`](api/config.py)). |

---

## Quickstart (Local Setup)

**Prerequisites:** Python `3.11+`, Node.js `20+`, and free API keys for [Google Gemini](https://aistudio.google.com/) and [Groq](https://console.groq.com/).

### 1. Clone and configure environment

```bash
git clone https://github.com/abdullahiftikharcode/Vigil.git
cd Vigil
```

Create `.env` in the repo root (gitignored, never committed):

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
GROQ_API_KEY=your_groq_api_key

# Optional supervisor alerts
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_CHAT_ID=your_chat_id
WAHA_URL=http://localhost:3001
WAHA_SESSION=default
WAHA_CHAT_ID=923001234567
```

### 2. Install dependencies & build the manual index

```bash
pip install -r api/requirements.txt
python -m agent.ingest
```

Expected output:

```text
{'chunks': 216}
```

### 3. Run the backend and dashboard

```bash
# Terminal 1: FastAPI backend (port 8000)
python -m uvicorn api.main:app --port 8000 --reload

# Terminal 2: Next.js dashboard (port 3000)
cd web
npm install
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev
```

Open **http://localhost:3000** in your browser.

---

## Verify Everything

Every module enforces its own contract via an automated check script:

```bash
python -m ml.check      # validates sample, single-row, and unseen machine IDs
python -m agent.check   # validates English, Roman Urdu, and Urdu RAG + citations
python -m api.check     # validates all FastAPI endpoints, auto-WOs, config & CORS
cd web && npm run lint && npx tsc --noEmit && npm run build
```

<details>
<summary>Retrain the ML model from raw Kaggle data (optional — pre-trained artifacts are committed)</summary>

1. Configure Kaggle credentials (`~/.kaggle/kaggle.json`) and download the dataset per [`_shared/dataset.md`](_shared/dataset.md):

```bash
kaggle datasets download -d arnabbiswas1/microsoft-azure-predictive-maintenance -p data/raw --unzip
```

2. Rebuild `ml/artifacts/` (`model.pkl`, `thresholds.json`, `metrics.json`) and `data/sample/`:

```bash
python -m ml.train
```

</details>

---

## Model Evaluation (Time-Based Split)

Trained on the **Microsoft Azure Predictive Maintenance** main dataset (`arnabbiswas1/microsoft-azure-predictive-maintenance`) and evaluated strictly on future unseen months (**Train:** Jan–Aug 2015, `582,600` rows · **Test:** Sep–Dec 2015, `293,500` rows) from [`ml/artifacts/metrics.json`](ml/artifacts/metrics.json) at `threshold_red = 0.60`:

| Metric | Score | Per-Component Classifier | F1 |
|---|---|---|---|
| **Precision** | `0.9644` | `comp1` | `0.9995` |
| **Recall** | `0.9835` | `comp2` | `0.9983` |
| **F1 Score** | `0.9739` | `comp3` | `0.9957` |
| **ROC-AUC** | `0.9998` | `comp4` | `1.0000` |

---

## Architecture & Repository Map

Vigil follows **ICM (Interpretable Context Methodology)**: every module owns one job, documents its contract in `CONTEXT.md`, and shares interfaces only through [`_shared/`](_shared/).

| Folder | Responsibility | Key Files |
|---|---|---|
| [`_shared/`](_shared/) | Cross-module contracts & design tokens | [`prediction-contract.md`](_shared/prediction-contract.md), [`api-contract.md`](_shared/api-contract.md), [`design.md`](_shared/design.md), [`dataset.md`](_shared/dataset.md) |
| [`ml/`](ml/) | Feature engineering, training, `predict()` | [`features.py`](ml/features.py), [`train.py`](ml/train.py), [`predict.py`](ml/predict.py), [`check.py`](ml/check.py) |
| [`agent/`](agent/) | PDF RAG, repair history, Urdu/EN voice | [`ingest.py`](agent/ingest.py), [`core.py`](agent/core.py), [`lang.py`](agent/lang.py), [`llm.py`](agent/llm.py) |
| [`api/`](api/) | FastAPI server, work orders, alerts, Modal & WAHA | [`main.py`](api/main.py), [`state.py`](api/state.py), [`config.py`](api/config.py), [`alerts.py`](api/alerts.py), [`modal_app.py`](api/modal_app.py), [`waha_modal.py`](api/waha_modal.py) |
| [`web/`](web/) | Next.js dashboard, chat, work orders, settings | [`Dashboard.tsx`](web/src/components/Dashboard.tsx), [`Chat.tsx`](web/src/components/Chat.tsx), [`settings/page.tsx`](web/src/app/settings/page.tsx) |
| [`data/`](data/) | Committed 7-day sample (`raw/` gitignored) | [`sample/`](data/sample/), [`CONTEXT.md`](data/CONTEXT.md) |
| [`docs/`](docs/) | Plan, pitch, demo & handoffs | [`PLAN.md`](docs/PLAN.md), [`Vigil-pitch-deck.pdf`](docs/Vigil-pitch-deck.pdf), [`demo-runbook.md`](docs/demo-runbook.md), [`handoff-ml.md`](docs/handoff-ml.md) |

---

## Team

- **Ahmad** (`ahmad1036`) — RAG & Urdu/English voice agent, FastAPI & Modal architecture, Next.js UI & design system
- **Muhammad Abdullah** ([@abdullahiftikharcode](https://github.com/abdullahiftikharcode)) — Failure-prediction ML pipeline & evaluation, Modal/Vercel deployment, Modal-hosted WAHA WhatsApp QR pairing, multi-recipient alerts, live Settings & custom PDF RAG upload
- **Faizan** ([@faizanamer123](https://github.com/faizanamer123)) — 5-slide judge pitch deck ([`docs/Vigil-pitch-deck.pdf`](docs/Vigil-pitch-deck.pdf)), pitch narrative & slide outline, Stage 6 submission / demo planning (`docs/pitch-outline.md`, `docs/demo-runbook.md`, `docs/kickoff-notes.md`), business-impact story for Infinity Hack '26

## License

Built for The Infinity Hack '26 (AI Track). No separate `LICENSE` file is currently attached; contact the authors before redistributing.
