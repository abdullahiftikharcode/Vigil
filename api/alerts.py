"""Supervisor alerts: Telegram if configured, else log."""

from __future__ import annotations

import logging
import os

import httpx

log = logging.getLogger("vigil.alerts")


def format_message(machine: dict, wo_id: str) -> str:
    reasons = machine.get("reasons") or []
    top = reasons[0]["text"] if reasons else "n/a"
    return (f"VIGIL ALERT: Machine {machine['machine_id']} at risk\n"
            f"Failure probability (24h): {machine['failure_prob']:.0%}\n"
            f"Likely component: {machine.get('likely_component') or 'unknown'}\n"
            f"Top reason: {top}\n"
            f"Work order: {wo_id}")


def _resolve_chat_id(override: str | None = None) -> tuple[bool, str | None, str | None]:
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


def send_alert(machine: dict, wo_id: str) -> bool:
    """Returns True only if the message was delivered. Never raises, never blocks long."""
    text = format_message(machine, wo_id)
    enabled, token, chat = _resolve_chat_id()
    if not enabled:
        log.info("alert skipped (telegram disabled in config)")
        return False
    if not token or not chat:
        log.warning("alert (telegram not configured): %s", text.replace("\n", " | "))
        return False
    try:
        r = httpx.post(f"https://api.telegram.org/bot{token}/sendMessage",
                       json={"chat_id": chat, "text": text}, timeout=3.0)
        ok = r.status_code == 200
        if not ok:
            log.warning("telegram returned HTTP %s", r.status_code)
        return ok
    except Exception as e:  # network down, bad token...
        log.warning("telegram failed: %s", type(e).__name__)
        return False


def send_test_alert(chat_id_override: str | None = None) -> tuple[bool, str]:
    enabled, token, chat = _resolve_chat_id(chat_id_override)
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
            return True, f"Test alert sent to chat {chat}."
        return False, f"Telegram returned HTTP {r.status_code}"
    except Exception as e:
        return False, f"Failed to reach Telegram: {type(e).__name__}"
