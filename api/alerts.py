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


def send_alert(machine: dict, wo_id: str) -> bool:
    """Returns True only if the message was delivered. Never raises, never blocks long."""
    text = format_message(machine, wo_id)
    token, chat = os.getenv("TELEGRAM_BOT_TOKEN"), os.getenv("TELEGRAM_CHAT_ID")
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
