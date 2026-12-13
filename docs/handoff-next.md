# Handoff: agent, API, web and deploy (from Ahmad)

Written 13 Dec 2026, late night. Submission is 14 Dec, 4:00 PM; code freeze 5:00 PM. Commit at least every 3 hours. Never commit `.env` or keys.

## Live
- App (Vercel, project `vigil`, Ahmad's account): https://vigil-tau-lyart.vercel.app
- API (Modal app `vigil-api`, workspace `ahmedliaqat1036`): https://ahmedliaqat1036--vigil-api-web.us-east.modal.run
- Vercel is NOT linked to GitHub. Redeploy from `web/` with `npx vercel --prod`, which needs Ahmad's Vercel login, or make your own Vercel project and set `NEXT_PUBLIC_API_URL` to the API URL.

## What works
- **Dashboard:** 100 machines, Risk / Watch / OK statuses, the jam-style cycling status pill (`web/src/components/StatusPill.tsx`, icons in `web/public/icons/`), machine detail, the drawer, scoring pasted CSV rows.
- **Ask:** manual Q&A with page citations in English, Roman Urdu and Urdu (`agent/`, Wilo pump manual).
- **Voice:** Groq Whisper. Urdu speech comes back in Urdu script; it re-runs with `language="ur"` when Whisper hears Hindi. Recording stops on silence, and the text lands in the input box for review. **Not yet tested with a real mic in a browser; test it.**
- **Work orders:** created and saved on the Modal Volume `vigil-data`.
- **Metrics page:** shows "not trained" until the real model lands.
- **Checks:** `ml/check.py`, `agent/check.py` and `api/check.py` all pass. In `web/`, `npm run lint` and `npx tsc --noEmit` are clean.

## Backend sleeps when idle (to save credits)
- `api/modal_app.py`: `min_containers=0`, `scaledown_window=300`. A wake takes roughly 25–35 s and preloads the manual index.
- The web app shows a friendly "getting ready" state during the wake, and pings `/api/health` every 4 minutes while a tab is visible (`web/src/lib/api.ts`, `web/src/components/WakeStatus.tsx`).
- **For judging:** set `min_containers=1`, redeploy, and set it back to 0 afterwards. It costs about $0.11/hour.
- **Credits:** about $0.75 of this month's $30 Modal credit is left (it renews on 1 January). A new Modal account needs a card. **Decide where the backend lives**: add a card, move to another workspace, or use another host. Then redeploy and point the frontend at the new URL.
- **Redeploy:** from the repo root, run `PYTHONUTF8=1 PYTHONIOENCODING=utf-8 .venv/Scripts/modal.exe deploy api/modal_app.py`. It reads `GEMINI_API_KEY`, `GEMINI_MODEL` and `GROQ_API_KEY` from `.env` (ask Ahmad for the values; never commit them).

## Open items, in order
0. **Move the backend to YOUR Modal account** (Ahmad's credits are almost used up). Ahmad will also add you as a member of his Modal workspace `ahmedliaqat1036`, so you can see the current app and logs, and stop it after the move:
   1. Install the Modal client: `pip install modal`.
   2. Log in: `modal token new`.
   3. Put the three keys in your own `.env`, taken from Ahmad.
   4. Deploy with `PYTHONUTF8=1 modal deploy api/modal_app.py`. It creates the `vigil-data` Volume for you.
   5. Test the new URL: `<new-url>/api/health` should return `ok`.
   6. Point the frontend at it: set `NEXT_PUBLIC_API_URL` to the new URL on Vercel, or in your own Vercel project, then redeploy `web/`.
   7. Update the URL above and in `api/CONTEXT.md`.
   8. Stop the old app: `modal app stop vigil-api` in Ahmad's workspace, which you can do once you're a member.

   The old work orders don't carry over, which is fine.
1. **ML model:** the ML owner merges `ml/` artifacts and `data/sample/` (see `docs/handoff-ml.md`). Run `python ml/check.py`, then redeploy Modal. Until then, scores come from a heuristic stub on synthetic data.
2. **Telegram alerts:** create a bot with @BotFather, then add `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` to the Modal secret in `api/modal_app.py` (`_env` keys) and redeploy. The code in `api/alerts.py` is ready.
3. **Pill pinch (the "divot") and responsiveness are unfinished.** The pinch doesn't look right yet. Likely causes, found by reading the code (not checked visually):
   - The neck is a separate stretched SVG (`preserveAspectRatio="none"`, 0.875em tall) between the tile (1.22em) and the word block (1.25em). Its curves don't flow out of their 0.28em corners, which leaves seams and notches.
   - Suggested fix: draw tile + neck + block as **one** SVG path behind the content, sized from the measured word width; make both blocks the same height; use tangent-continuous curves with a pinch at least 0.4em deep; cross-fade the fill colour; and animate the width with the existing Slot.
   - Then check phones at 320–430 px, tablet and desktop for overflow.
4. **Submission material:** README (setup, architecture, team names), a 3-minute demo video, and a 5-slide deck.
5. **Repo:** make it public before submission (repo owner).
6. **Modal access:** Ahmad adds you under modal.com → workspace settings → Members.

## Run locally
- **API:** `.venv/Scripts/python -m uvicorn api.main:app --port 8000`. On first run, also run `python -m agent.ingest` to build the manual index.
- **Web:** in `web/`, run `NEXT_PUBLIC_API_URL=http://localhost:8000 npx next dev -p 3000`.
- **Dev only:** `http://localhost:3000/?simulateWake=30000` previews the getting-ready state.

Folder map and rules: [AGENTS.md](../AGENTS.md), [CONTEXT.md](../CONTEXT.md). API shapes: [_shared/api-contract.md](../_shared/api-contract.md).
