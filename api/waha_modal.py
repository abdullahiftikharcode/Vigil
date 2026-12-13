"""Modal deploy for the WAHA (WhatsApp HTTP API) container.

Run from repo root: PYTHONUTF8=1 modal deploy api/waha_modal.py
"""
from pathlib import Path
import os
import subprocess
import threading
import time

import modal

ROOT = Path(__file__).resolve().parent.parent

app = modal.App("vigil-waha")

_env: dict[str, str] = {
    "WHATSAPP_DEFAULT_ENGINE": "NOWEB",
    "WHATSAPP_API_PORT": "3000",
    "WHATSAPP_RESTART_ALL_SESSIONS": "True",
    "WAHA_PRINT_QR": "False",
}
if not os.getenv("MODAL_IS_REMOTE") and (ROOT / ".env").exists():
    from dotenv import dotenv_values

    _vals = dotenv_values(ROOT / ".env")
    if _vals.get("WAHA_API_KEY"):
        _env["WAHA_API_KEY"] = str(_vals["WAHA_API_KEY"])

secret = modal.Secret.from_dict(_env)

image = modal.Image.from_registry(
    "devlikeapro/waha:latest",
    add_python="3.12",
)

sessions_vol = modal.Volume.from_name("vigil-waha-sessions", create_if_missing=True)


@app.function(
    image=image,
    secrets=[secret],
    volumes={"/app/.sessions": sessions_vol},
    min_containers=0,
    max_containers=1,
    scaledown_window=900,
    timeout=3600,
    cpu=1,
    memory=1024,
)
@modal.concurrent(max_inputs=32)
@modal.web_server(3000, startup_timeout=90)
def waha():
    subprocess.Popen(["/entrypoint.sh"])

    def _commit_loop():
        while True:
            time.sleep(10)
            try:
                sessions_vol.commit()
            except Exception:
                pass

    threading.Thread(target=_commit_loop, daemon=True).start()
