# web - the dashboard and chat UI

One job: the Next.js frontend in the chosen look (direction B, "Jam ink + lime"): the machine dashboard, the machine detail with reasons and history, the technician chat (text and voice), work orders, and the accuracy report.

status: built against the API contract and run against the real API; `npm run build` and `npm run lint` pass. Wake-on-use, keep-alive and voice auto-stop in place; UI audit pass done at 1440 and 390 widths.

## Inputs
- Reference: `_shared/api-contract.md` (every call it makes)
- Reference: `_shared/design.md` (the look: colors, type, components)

Do NOT load: `ml/`, `agent/`, `api/` internals. Talk to the API only.

## Map
- Routes: `/` dashboard (grid, filters, drawer, "Test with new sensor rows"), `/machines/[id]`, `/ask` (chat, `?machine=4`), `/work-orders`, `/model`.
- `src/lib/api.ts` typed client; `src/lib/mock.ts` demo data; `src/lib/store.tsx` shared state, polls every 30 s.
- Mock mode: `NEXT_PUBLIC_USE_MOCK=1` always uses demo data. Otherwise, if the API is unreachable, calls fall back to demo data and the nav shows a "Demo data" chip.

## Wake on use
The API scales to zero after idle, so the first load can take 20-60 s. `src/lib/api.ts` owns this:
- On load it polls `/api/health` (every 2-3 s, up to 90 s). Meanwhile the UI shows a calm "getting ready" state (shimmering placeholders and a pill with copy that changes at 0 s, 8 s and 20 s; `components/WakeStatus.tsx`). Only after 90 s without an answer does it fall back to demo data and the "Demo data" chip; it re-checks after each 20 s cooldown.
- Chat, voice, scoring and work-order calls wait for readiness instead of failing. Timeouts once ready: 20 s default, 45 s chat, 60 s score, 120 s voice. A network failure re-runs the wake once before falling back.
- Keep-alive: while the tab is visible it pings `/api/health` every 4 min; hidden tabs stop. Becoming visible pings at once, and a slow ping shows a small "Reconnecting…" chip in the nav.
- Dev-only test: open any page with `?simulateWake=30000` (or set `NEXT_PUBLIC_SIMULATE_WAKE_MS`) to hold health "down" for that long. Ignored in production builds.

## Voice
The mic records, auto-stops after about 1.5 s of silence (hard cap 30 s, 8 s if nothing is heard), shows a live level meter, then puts the transcript in the input (RTL and Nastaliq for Urdu) for review before Enter.

## Process
1. `cd web && npm install && cp .env.example .env.local && npm run dev` (port 3000). API base from `NEXT_PUBLIC_API_URL`.
2. Deploy on Vercel with `NEXT_PUBLIC_API_URL` set to the hosted API.

## Outputs
- the built site, deployed on Vercel

## Check
`cd web && npm run build && npm run lint` succeed with no errors, and with the API running locally a person sees the grid, opens a red machine, asks a Roman Urdu question and gets cited steps.
