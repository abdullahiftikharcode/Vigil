# Vigil — 5-Slide Pitch Outline (Stage 6)

Owner: **Faizan** ([@faizanamer123](https://github.com/faizanamer123)). Final deck: [Vigil-pitch-deck.pdf](Vigil-pitch-deck.pdf).

Target: ~30–40 s spoken per slide. Keep product UI for the live demo, not screenshots on every slide.

## Slide 1 — Problem
- Pakistani factory floors still run on paper registers and unread 500-page English manuals.
- Breakdowns are reactive: a hot motor / noisy bearing becomes hours of downtime.
- Technicians need Urdu / Roman Urdu guidance with the exact manual page, not a generic chatbot.

## Slide 2 — Solution
- **Vigil**: AI maintenance engineer — predicts failure ~24h ahead, explains why in plain language, guides the fix, opens the work order, and alerts supervisors.
- One loop: sensors → risk → Ask Vigil → WO + Telegram/WhatsApp.

## Slide 3 — Demo (point at live app)
- Dashboard Risk filter → machine drawer reasons → spiked row flips red.
- Roman Urdu / Urdu voice or text with page citations → create work order → alert path.

## Slide 4 — Tech
- Dual `HistGradientBoosting` on Azure PdM (`F1 0.974`, time-based split).
- Page-cited RAG (Wilo + uploadable PDFs), Gemini↔Groq fallback, Whisper EN/Urdu.
- FastAPI on Modal (scale-to-zero), Next.js on Vercel, WAHA WhatsApp + Telegram.

## Slide 5 — Impact & ask
- Less unplanned downtime, faster first-time fixes on the floor, zero-touch supervisor alerts.
- Live: `vigil-seven-psi.vercel.app` · public GitHub · under-3-minute demo video.
