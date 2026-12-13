"""Supervisor alerts: Telegram and WhatsApp (WAHA) if configured, else log."""

from __future__ import annotations

import logging
import os
import re

import httpx

log = logging.getLogger("vigil.alerts")


def format_message(machine: dict, wo_id: str) -> str:
    reasons = machine.get("reasons") or []
    top = reasons[0]["text"] if reasons else "n/a"
    return (
        f"VIGIL ALERT: Machine {machine['machine_id']} at risk\n"
        f"Failure probability (24h): {machine['failure_prob']:.0%}\n"
        f"Likely component: {machine.get('likely_component') or 'unknown'}\n"
        f"Top reason: {top}\n"
        f"Work order: {wo_id}"
    )


def _normalize_waha_chat_id(raw: str) -> str:
    s = raw.strip()
    if not s:
        return ""
    if "@" in s:
        return s
    digits = re.sub(r"[^\d]", "", s)
    return f"{digits}@c.us" if digits else ""


def _resolve_telegram(override: str | None = None) -> tuple[bool, str | None, str | None]:
    enabled = True
    cfg_chat = ""
    try:
        from . import config as cfg_mod

        c = cfg_mod.get()
        enabled = bool(c.get("telegram_enabled", True))
        cfg_chat = str(c.get("telegram_chat_id") or "").strip()
    except Exception:
        pass
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat = (override or "").strip() or cfg_chat or os.getenv("TELEGRAM_CHAT_ID")
    return enabled, token, chat


def _resolve_waha(
    override_url: str | None = None,
    override_session: str | None = None,
    override_chat_id: str | None = None,
    override_api_key: str | None = None,
) -> tuple[bool, str, str, str, str]:
    enabled = bool(os.getenv("WAHA_URL"))
    url = (os.getenv("WAHA_URL") or "").strip().rstrip("/")
    session = (os.getenv("WAHA_SESSION") or "default").strip()
    chat = (os.getenv("WAHA_CHAT_ID") or "").strip()
    api_key = (os.getenv("WAHA_API_KEY") or "").strip()
    try:
        from . import config as cfg_mod

        c = cfg_mod.get()
        enabled = bool(c.get("waha_enabled", enabled))
        if c.get("waha_url"):
            url = str(c["waha_url"]).strip().rstrip("/")
        if c.get("waha_session"):
            session = str(c["waha_session"]).strip()
        if c.get("waha_chat_id"):
            chat = str(c["waha_chat_id"]).strip()
        if c.get("waha_api_key"):
            api_key = str(c["waha_api_key"]).strip()
    except Exception:
        pass
    if override_url and override_url.strip():
        url = override_url.strip().rstrip("/")
    if override_session and override_session.strip():
        session = override_session.strip()
    if override_chat_id and override_chat_id.strip():
        chat = override_chat_id.strip()
    if override_api_key and override_api_key.strip() and override_api_key.strip() != "__KEEP__":
        api_key = override_api_key.strip()
    return enabled, url, session or "default", _normalize_waha_chat_id(chat), api_key


def _send_telegram(text: str, timeout: float = 3.0) -> bool:
    enabled, token, chat = _resolve_telegram()
    if not enabled or not token or not chat:
        return False
    try:
        r = httpx.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat, "text": text},
            timeout=timeout,
        )
        ok = r.status_code == 200
        if not ok:
            log.warning("telegram returned HTTP %s", r.status_code)
        return ok
    except Exception as e:
        log.warning("telegram failed: %s", type(e).__name__)
        return False


def _send_waha(
    text: str,
    timeout: float = 5.0,
    url: str | None = None,
    session: str | None = None,
    chat_id: str | None = None,
    api_key: str | None = None,
    force: bool = False,
) -> tuple[bool, str]:
    enabled, w_url, w_sess, w_chat, w_key = _resolve_waha(url, session, chat_id, api_key)
    if not force and not enabled:
        return False, "WhatsApp alerts are disabled in settings."
    if not w_url:
        return False, "WAHA server URL is not configured."
    if not w_chat:
        return False, "WhatsApp recipient phone or chatId is not configured."
    headers = {"Content-Type": "application/json", "Accept": "application/json"}
    if w_key:
        headers["X-Api-Key"] = w_key
    try:
        r = httpx.post(
            f"{w_url}/api/sendText",
            headers=headers,
            json={"session": w_sess, "chatId": w_chat, "text": text},
            timeout=timeout,
        )
        if 200 <= r.status_code < 300:
            return True, f"WhatsApp message sent to {w_chat} via WAHA ({w_sess})."
        return False, f"WAHA returned HTTP {r.status_code}"
    except Exception as e:
        log.warning("waha failed: %s", type(e).__name__)
        return False, f"Failed to reach WAHA: {type(e).__name__}"


def waha_status() -> dict:
    enabled, w_url, w_sess, _, w_key = _resolve_waha()
    if not w_url:
        return {"configured": False, "enabled": enabled, "status": "unconfigured"}
    headers = {"Accept": "application/json"}
    if w_key:
        headers["X-Api-Key"] = w_key
    try:
        r = httpx.get(f"{w_url}/api/sessions/{w_sess}", headers=headers, timeout=3.0)
        if 200 <= r.status_code < 300:
            data = r.json()
            return {"configured": True, "enabled": enabled, "status": str(data.get("status") or "UNKNOWN")}
        return {"configured": True, "enabled": enabled, "status": f"HTTP {r.status_code}"}
    except Exception:
        return {"configured": True, "enabled": enabled, "status": "UNREACHABLE"}


def send_alert(machine: dict, wo_id: str) -> bool:
    """Returns True if delivered to at least one configured channel. Never raises."""
    text = format_message(machine, wo_id)
    tg_ok = _send_telegram(text)
    waha_ok, _ = _send_waha(text)
    if not tg_ok and not waha_ok:
        log.warning("alert (no channel delivered): %s", text.replace("\n", " | "))
    return tg_ok or waha_ok


def send_test_alert(
    channel: str = "telegram",
    chat_id_override: str | None = None,
    waha_url: str | None = None,
    waha_session: str | None = None,
    waha_api_key: str | None = None,
) -> tuple[bool, str]:
    if channel == "waha":
        return _send_waha(
            "Vigil test alert: WhatsApp notifications via WAHA are active.",
            timeout=8.0,
            url=waha_url,
            session=waha_session,
            chat_id=chat_id_override,
            api_key=waha_api_key,
            force=True,
        )

    enabled, token, chat = _resolve_telegram(chat_id_override)
    if not enabled and not chat_id_override:
        return False, "Telegram alerts are disabled in settings."
    if not token:
        return False, "TELEGRAM_BOT_TOKEN is not configured on the server."
    if not chat:
        return False, "No Telegram Chat ID configured."
    try:
        r = httpx.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": chat, "text": "Vigil test alert: supervisor notifications are active."},
            timeout=6.0,
        )
        if r.status_code == 200:
            return True, f"Test alert sent to Telegram chat {chat}."
        return False, f"Telegram returned HTTP {r.status_code}"
    except Exception as e:
        return False, f"Failed to reach Telegram: {type(e).__name__}"
