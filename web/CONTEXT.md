# web - the dashboard and chat UI

One job: the Next.js frontend in the chosen look (direction B, "Jam ink + lime"): the machine dashboard, the machine detail with reasons and history, the technician chat (text and voice), work orders, and the accuracy report.

status: built against the API contract; `npm run build` and `npm run lint` pass; all routes render with demo data. Not yet run against the real API.

## Inputs
- Reference: `_shared/api-contract.md` (every call it makes)
- Reference: `_shared/design.md` (the look: colors, type, components)

Do NOT load: `ml/`, `agent/`, `api/` internals. Talk to the API only.

## Map
- Routes: `/` dashboard (grid, filters, drawer, "Test with new sensor rows"), `/machines/[id]`, `/ask` (chat, `?machine=4`), `/work-orders`, `/model`.
- `src/lib/api.ts` typed client; `src/lib/mock.ts` demo data; `src/lib/store.tsx` shared state, polls every 30 s.
- Mock mode: `NEXT_PUBLIC_USE_MOCK=1` always uses demo data. Otherwise, if the API is unreachable, calls fall back to demo data and the nav shows a "Demo data" chip.

## Process
1. `cd web && npm install && cp .env.example .env.local && npm run dev` (port 3000). API base from `NEXT_PUBLIC_API_URL`.
2. Deploy on Vercel with `NEXT_PUBLIC_API_URL` set to the hosted API.

## Outputs
- the built site, deployed on Vercel

## Check
`cd web && npm run build && npm run lint` succeed with no errors, and with the API running locally a person sees the grid, opens a red machine, asks a Roman Urdu question and gets cited steps.
