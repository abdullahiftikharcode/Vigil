# Infinity Hack '26 — Submission readiness (AI Track)

Checked against `Infinity_Hack_26_AI_Track_Problem_Statement.pdf`.  
Deadlines: **submit by 14 Dec 4:00 PM** · **code freeze 5:00 PM**.

## Form / package (must hand in)

| Item | Status | Where |
|---|---|---|
| Public GitHub repo + README (setup, architecture, team) | **BLOCKER — still private** | Owner must flip [abdullahiftikharcode/Vigil](https://github.com/abdullahiftikharcode/Vigil) → **Public** |
| Live app link | ✅ Ready | https://vigil-seven-psi.vercel.app/ |
| Live API health | ✅ Ready (`model_ready: true`) | https://abdullahiftikharcode--vigil-api-web.us-east.modal.run/api/health |
| 3-minute demo video | ✅ Ready | [Vimeo](https://vimeo.com/1255080591) · [Google Drive](https://drive.google.com/file/d/1ghKa_l541vilvcoJImWkOp2Vk7TSKquo/view?usp=sharing) |
| 5-slide pitch deck | ✅ Ready (uncommitted locally) | [`Vigil-pitch-deck.pdf`](Vigil-pitch-deck.pdf) |
| Commits ~every 3h | ✅ History filled through morning/noon | GitHub `main` |
| No API keys in GitHub | ✅ `.env` / `data/raw/` never in history | Keep local only |
| Final push before freeze | ⏳ Pitch + Faizan credits still **uncommitted** | Commit/push before 4–5 PM |

## Rubric coverage (Level 3 target)

| Criteria | Marks | Vigil |
|---|---|---|
| Failure prediction quality | 20 | ✅ Azure PdM, F1 ~0.974, `/model` report, live CSV score |
| Manual Q&A + page refs | 20 | ✅ Wilo RAG + uploadable PDFs, citations |
| Urdu / voice | 10 | ✅ EN / Roman Urdu / Urdu + mic / Whisper |
| Automation (WO + alerts) | 15 | ✅ Auto WO, Telegram + WAHA WhatsApp |
| Ease of use & live demo | 15 | ✅ Live deploy, screenshots, demo video |
| Code quality, README & architecture | 10 | ✅ ICM folders, README, screenshots (push credits/deck) |
| Business impact & pitch | 10 | ✅ Pitch deck + outline (Faizan) |

## Live-test prep (judges send new questions + sensor rows)

- [x] API keep-warm deployed: `min_containers=1` + Modal cron `keepwarm` every 4 min (see `api/modal_app.py`). After hack: redeploy with `VIGIL_KEEP_WARM=0`.
- [ ] Open live app once before judges arrive (sanity)
- [ ] Smoke: Risk machine drawer → Ask Roman Urdu → citation expands → Score example CSV → WO list
- [ ] Settings: Telegram/WhatsApp still connected if you will demo alerts
- [ ] Demo video links must be **anyone with the link** (Vimeo + Drive)

## Do before submit form

1. **Make repo public** (only remaining hard blocker).
2. **Commit & push**: pitch PDF + Faizan/README/PLAN updates (and optional problem-statement copy under `docs/` if you want it in-repo).
3. Paste into form: **GitHub URL**, **live app URL**, **demo video URL**, **pitch deck** (PDF or link).
4. Stop product code changes after **5:00 PM**.
