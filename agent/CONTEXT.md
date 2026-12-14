# agent - answer, search, act

One job: take a technician's question (Urdu, Roman Urdu or English; text or voice) plus a machine's risk and history, and return repair steps with manual page references, related past repairs and an explanation. Entry points: `_shared/api-contract.md`, "Python entry points".

status: working; `check.md` passes (6 questions, EN/Roman Urdu/Urdu; latest gate ran Gemini-primary with Groq fallback still wired). Voice (`transcribe`) untested without audio.

## Inputs
- Working: the technician's question; `predict()` output for the machine (shape in `_shared/prediction-contract.md`)
- Reference: machine manual PDFs in `agent/manuals/`, now `Wilo-Vertical-Turbine-IOM.pdf` (source in `agent/manuals/SOURCES.md`); index auto-builds into `agent/index/` (gitignored)
- Config: `.env` (`GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`); LLM code falls back to newer model names if the configured one is retired
- Working: the machine's history events, passed in by `api/`
- Reference: `_shared/api-contract.md` (`ChatAnswer` shape)

Do NOT load: `ml/` internals. Call `predict()` only.

## Process
1. Detect language; transcribe voice with Whisper first.
2. Search the manual (PDF → chunks → vector index) and the repair history.
3. LLM (Gemini, Groq as fallback) writes the answer in the question's language, citing manual page numbers.
4. `make_work_order_steps()` turns a machine's prediction into steps + citations; `api/` owns storing work orders and sending alerts.

## Outputs
- `ChatAnswer` dicts; work-order steps; transcripts

## Check
Run `.venv\Scripts\python agent/check.py` from the repo root: a fixed set of questions (English, Urdu script, Roman Urdu) each returns a valid `ChatAnswer` in the question's language with at least one citation whose page really contains the cited snippet. Writes `agent/check.md`, first line `pass` or `fail: <why>`.
