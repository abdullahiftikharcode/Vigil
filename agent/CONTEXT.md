# agent - answer, search, act

One job: take a technician's question (Urdu, Roman Urdu or English; text or voice) plus a machine's risk, and return repair steps with a manual page reference, related past repairs, and when needed a work order and an alert.

status: not started

## Inputs
- Working: the technician's question; `predict()` output for the machine (shape in `_shared/prediction-contract.md`)
- Reference: machine manual PDFs in `agent/manuals/`
- Reference: `data/sample/PdM_errors.csv`, `PdM_maint.csv`, `PdM_failures.csv` (repair history)

Do NOT load: `ml/` internals. Call `predict()` only.

## Process
1. Detect language; transcribe voice with Whisper first.
2. Search the manual (PDF → chunks → vector index) and the repair history.
3. LLM (Gemini, Groq as fallback) writes the answer in the question's language, citing manual page numbers.
4. Tools: create a work order; send an alert when a machine turns red.

## Outputs
- answer text with page references; work orders; alert messages

## Check
A fixed set of test questions (English, Urdu, Roman Urdu) each returns steps with a correct manual page number.
