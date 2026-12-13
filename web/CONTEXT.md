# web - the dashboard and chat UI

One job: the Next.js frontend in the chosen look (direction B, "Jam ink + lime"): the machine dashboard, the machine detail with reasons and history, the technician chat (text and voice), work orders, and the accuracy report.

status: not started

## Inputs
- Reference: `_shared/api-contract.md` (every call it makes)
- Reference: `_shared/design.md` (the look: colors, type, components)

Do NOT load: `ml/`, `agent/`, `api/` internals. Talk to the API only.

## Process
1. `cd web && npm install && npm run dev` (port 3000). API base from `NEXT_PUBLIC_API_URL`.

## Outputs
- the built site, deployed on Vercel

## Check
`cd web && npm run build` succeeds with no type errors, and with the API running locally a person sees the grid, opens a red machine, asks a Roman Urdu question and gets cited steps.
