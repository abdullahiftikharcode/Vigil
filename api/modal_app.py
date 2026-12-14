"""Modal deploy for the Vigil API. Run from repo root: modal deploy api/modal_app.py"""
from pathlib import Path
import os

import modal

ROOT = Path(__file__).resolve().parent.parent
APP_DIR = "/app"

app = modal.App("vigil-api")

# Secrets are read from .env at deploy time (only these keys; never HF_TOKEN).
_env = {}
if not os.getenv("MODAL_IS_REMOTE") and (ROOT / ".env").exists():
    from dotenv import dotenv_values
    _vals = dotenv_values(ROOT / ".env")
    _env = {
        k: _vals[k]
        for k in (
            "GEMINI_API_KEY",
            "GEMINI_MODEL",
            "GROQ_API_KEY",
            "TELEGRAM_BOT_TOKEN",
            "TELEGRAM_CHAT_ID",
            "WAHA_URL",
            "WAHA_API_KEY",
            "WAHA_SESSION",
            "WAHA_CHAT_ID",
        )
        if _vals.get(k)
    }
secret = modal.Secret.from_dict(_env)

image = (
    modal.Image.debian_slim(python_version="3.12")
    .pip_install("torch", index_url="https://download.pytorch.org/whl/cpu")
    .pip_install(
        "fastapi", "uvicorn[standard]", "pandas", "numpy", "python-dotenv", "httpx",
        "python-multipart", "google-genai", "groq", "pymupdf", "sentence-transformers",
        "scikit-learn==1.8.0", "joblib",
    )
    .env({"HF_HOME": "/app/.hf", "PYTHONPATH": APP_DIR, "PYTHONUNBUFFERED": "1"})
    .add_local_dir(ROOT / "_shared", f"{APP_DIR}/_shared", copy=True)
    .add_local_dir(ROOT / "ml", f"{APP_DIR}/ml", copy=True, ignore=["__pycache__", "**/__pycache__", "check.md"])
    .add_local_dir(ROOT / "agent", f"{APP_DIR}/agent", copy=True,
                   ignore=["index", "__pycache__", "**/__pycache__", "check.md"])
    .add_local_dir(ROOT / "api", f"{APP_DIR}/api", copy=True,
                   ignore=["data", "__pycache__", "**/__pycache__", "check.md", "deploy_hf.py"])
)
if (ROOT / "data" / "sample").exists():
    image = image.add_local_dir(ROOT / "data" / "sample", f"{APP_DIR}/data/sample", copy=True)
image = image.workdir(APP_DIR).run_commands("python -m agent.ingest")

volume = modal.Volume.from_name("vigil-data", create_if_missing=True)


# Keep warm through judging / demo window (~3 days). About $0.11/hr while set to 1.
# Flip back to 0 after the hack to save credits. Frontend also keep-alives while a tab is open.
KEEP_WARM = os.getenv("VIGIL_KEEP_WARM", "1") != "0"
PUBLIC_API = "https://abdullahiftikharcode--vigil-api-web.us-east.modal.run"


@app.function(
    image=image,
    secrets=[secret],
    volumes={f"{APP_DIR}/api/data": volume},
    # min_containers=1 avoids cold starts for judges; scaledown still applies if set back to 0.
    min_containers=1 if KEEP_WARM else 0,
    max_containers=1,
    scaledown_window=300,
    timeout=3600,
    cpu=2,
    memory=2048,
)
@modal.concurrent(max_inputs=32)
@modal.asgi_app()
def web():
    import threading
    import time

    from api.main import app as fastapi_app
    from agent import ingest

    # Load the embedding model and manual index before taking requests, so the
    # first chat after a wake-up is as fast as any other. The web app shows its
    # "getting ready" state while this runs.
    try:
        ingest.search("pump vibration")
    except Exception as e:
        print("agent preload failed:", e)

    def _commit_loop():  # persist work_orders.json written under api/data
        while True:
            time.sleep(5)
            try:
                volume.commit()
            except Exception:
                pass

    threading.Thread(target=_commit_loop, daemon=True).start()
    return fastapi_app


# Self-ping every 4 minutes so even if min_containers is 0, scaledown_window (5 min) never fires.
_keepwarm_image = modal.Image.debian_slim(python_version="3.12").pip_install("httpx")


@app.function(
    image=_keepwarm_image,
    schedule=modal.Period(minutes=4),
    timeout=60,
)
def keepwarm():
    import httpx

    url = f"{PUBLIC_API}/api/health"
    try:
        r = httpx.get(url, timeout=45.0)
        print(f"keepwarm {url} -> {r.status_code} {r.text[:120]}")
    except Exception as e:
        print(f"keepwarm failed: {e}")
