# Vigil — Judge Demo Runbook (≈2:40)

Planning / demo narrative with Faizan (Stage 6). Live surfaces:
- App: https://vigil-seven-psi.vercel.app/
- API health: https://abdullahiftikharcode--vigil-api-web.us-east.modal.run/api/health
- Recorded demo: [Vimeo](https://vimeo.com/1255080591) · [Google Drive](https://drive.google.com/file/d/1ghKa_l541vilvcoJImWkOp2Vk7TSKquo/view?usp=sharing)

Before recording or presenting: open the app once and wait until `/api/health` shows `model_ready: true` (first wake after idle can take ~25 s). Optionally flip `min_containers=1` in `api/modal_app.py` and redeploy 10 minutes ahead so judges never wait.

## Script

1. **Dashboard (0:00–0:20)** — Show the 100-machine grid and Risk / Watch / OK filters. Open one red machine drawer: failure %, likely component, plain-English sensor deltas, 90-day history.
2. **Live score (0:20–0:45)** — On the same machine (or Score panel), paste / use example spiked rows so a machine flips to Risk with a vibration/temperature reason.
3. **Ask Vigil (0:45–1:25)** — Select that machine. Ask in Roman Urdu (`motor bohat garam ho rahi hai aur awaaz aa rahi hai`) or use the mic with English / اردو. Expand a manual page citation and the repair-history matches.
4. **Work order + alert (1:25–1:50)** — Create / show the auto work order; confirm Telegram and/or WhatsApp (WAHA) alert path from Settings if time allows.
5. **Chat history + settings (1:50–2:10)** — Open the searchable chat history modal; briefly show Settings (thresholds, recipients, PDF upload).
6. **Model card (2:10–2:25)** — `/model`: F1 `0.974`, ROC-AUC `0.9998`, time-based split note.
7. **Close (2:25–2:40)** — Return to dashboard; one-line impact (24h early warning + Urdu floor guidance + zero-touch WO/alerts).

## Fallback if API is cold

Keep the tab open with WakeStatus visible; narrate “backend waking on Modal free tier” while health polls. Do not switch to mock mode unless health fails past ~90 s.
