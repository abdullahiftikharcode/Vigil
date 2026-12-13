# API contract - what the backend serves and the agent returns

The seam between `web/` (Next.js), `api/` (FastAPI) and `agent/` (Python). Change it only in the same change as the code on both sides. Machine objects are exactly the dicts in [prediction-contract.md](prediction-contract.md).

Base URL: `NEXT_PUBLIC_API_URL` in the frontend (local default `http://localhost:8000`). All JSON. CORS open for the frontend origin.

## Endpoints

| Method + path | Body | Returns |
|---|---|---|
| `GET /api/health` | | `{"ok": true, "llm": "gemini"\|"groq"\|"none", "model_ready": bool}` |
| `GET /api/machines` | | `{"as_of": str, "source": "sample"\|"synthetic", "machines": [Machine]}` sorted highest risk first |
| `GET /api/machines/{id}` | | `{"machine": Machine, "history": [HistoryEvent]}` (last 90 days, newest first) |
| `POST /api/score` | `{"rows": [{"datetime","machineID","volt","rotate","pressure","vibration"}], "errors": [{"datetime","machineID","errorID"}]?}` | `{"machines": [Machine]}`: scores the given rows (judges' live test); also merges them into the server's current state |
| `GET /api/metrics` | | contents of `ml/artifacts/metrics.json`, or `{"available": false}` |
| `POST /api/chat` | `{"message": str, "machine_id": int?}` | `ChatAnswer` |
| `POST /api/voice` | multipart `audio` file | `{"text": str, "language": "ur"\|"en"\|"roman_ur"}` |
| `GET /api/work-orders` | | `{"work_orders": [WorkOrder]}` newest first |
| `POST /api/work-orders` | `{"machine_id": int, "problem": str?}` | `WorkOrder` (generated from the machine's prediction + manual steps) |
| `PATCH /api/work-orders/{id}` | `{"status": "open"\|"done"}` | updated `WorkOrder` |
| `GET /api/config` | | `{"config": RuntimeConfig, "telegram_configured": bool, "default_chat_id_set": bool, "waha_api_key_set": bool, "waha_status": {...}}` |
| `PUT /api/config` | partial `RuntimeConfig` | updated config + re-scored `"machines"` |
| `POST /api/config/reset` | | reset `RuntimeConfig` + re-scored `"machines"` |
| `POST /api/config/test-alert` | `{"channel": "telegram"\|"waha", "chat_ids": [str]?, ...}` | `{"ok": bool, "detail": str}` |
| `GET /api/waha/status` | `?waha_url=&waha_session=` | `{"configured": bool, "status": str, "qr": str?, "me": object?}` |
| `POST /api/waha/connect` | `{"waha_url": str?, "waha_session": str?, "waha_api_key": str?}` | starts WAHA session & returns status/QR |
| `POST /api/waha/disconnect` | `{"waha_url": str?, "waha_session": str?, "waha_api_key": str?}` | logs out WAHA session |
| `GET /api/manuals` | | `{"manuals": [ManualInfo], "total_chunks": int}` |
| `POST /api/manuals` | multipart `file` (`.pdf`, <= 20 MB) | `{"added": {...}, "manuals": [ManualInfo], "total_chunks": int}` |
| `DELETE /api/manuals/{name}` | | removes custom PDF + rebuilds index |

## Shapes

```ts
type HistoryEvent = { datetime: string; kind: "error" | "maint" | "failure"; detail: string }  // detail e.g. "error4", "comp2 replaced", "comp2 failed"

type Citation = { source: string; page: number; snippet: string }   // page is the PDF's printed-page index, 1-based

type ChatAnswer = {
  answer: string;                       // in the user's language: "en" | "ur" (Urdu script) | "roman_ur"
  language: "en" | "ur" | "roman_ur";
  steps: string[];                      // the repair steps on their own, same language
  citations: Citation[];                // at least one when the manual covered it
  history_matches: HistoryEvent[];      // past events on this machine relevant to the question
  explanation: string | null;           // why the machine is at risk, from Machine.reasons, translated
  suggested_work_order: boolean;        // true when the machine is red or the question describes a fault
  provider: "gemini" | "groq";
}

type WorkOrder = {
  id: string;                           // "WO-0001"
  created_at: string;
  machine_id: number;
  problem: string;
  priority: "low" | "medium" | "high"; // red → high, yellow → medium
  likely_component: string | null;
  steps: string[];
  citations: Citation[];
  assigned_to: string;                  // from a small roster in api/
  status: "open" | "done";
  alert_sent: boolean;
}
```

## Python entry points behind the API

- `ml.predict.predict(...)`: see prediction-contract.md.
- `agent.answer(message: str, machine: dict | None, history: list[dict]) -> dict` returns `ChatAnswer`.
- `agent.make_work_order_steps(machine: dict, problem: str | None) -> {"steps": [...], "citations": [...]}`.
- `agent.transcribe(audio_bytes: bytes, filename: str) -> {"text", "language"}`.
