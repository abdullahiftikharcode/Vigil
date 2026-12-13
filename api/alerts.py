"""Supervisor alerts: Telegram and WhatsApp (WAHA) multi-recipient alerting + WAHA session pairing."""

from __future__ import annotations

import logging
import os
import re
from typing import Any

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


def _resolve_telegram(override_chats: list[str] | None = None, override_token: str | None = None) -> tuple[bool, str | None, list[str]]:
    enabled = True
    cfg_tok = ""
    cfg_chats: list[str] = []
    try:
        from . import config as cfg_mod

        c = cfg_mod.get()
        enabled = bool(c.get("telegram_enabled", True))
        cfg_tok = str(c.get("telegram_bot_token") or "").strip()
        cfg_chats = [str(x).strip() for x in (c.get("telegram_chat_ids") or []) if str(x).strip()]
    except Exception:
        pass

    tok_in = (override_token or "").strip()
    if tok_in and tok_in != "__KEEP__":
        token: str | None = tok_in
    else:
        token = cfg_tok or os.getenv("TELEGRAM_BOT_TOKEN")

    if override_chats is not None:
        chats = [str(x).strip() for x in override_chats if str(x).strip()]
    elif cfg_chats:
        chats = cfg_chats
    else:
        env_c = (os.getenv("TELEGRAM_CHAT_ID") or "").strip()
        chats = [x.strip() for x in env_c.split(",") if x.strip()] if env_c else []
    return enabled, token, chats


def _resolve_waha(
    override_url: str | None = None,
    override_session: str | None = None,
    override_chats: list[str] | None = None,
    override_api_key: str | None = None,
) -> tuple[bool, str, str, list[str], str]:
    enabled = bool(os.getenv("WAHA_URL"))
    url = (os.getenv("WAHA_URL") or "").strip().rstrip("/")
    session = (os.getenv("WAHA_SESSION") or "default").strip()
    env_chats = (os.getenv("WAHA_CHAT_ID") or "").strip()
    chats = [x.strip() for x in env_chats.split(",") if x.strip()] if env_chats else []
    api_key = (os.getenv("WAHA_API_KEY") or "").strip()

    try:
        from . import config as cfg_mod

        c = cfg_mod.get()
        enabled = bool(c.get("waha_enabled", enabled))
        if c.get("waha_url"):
            url = str(c["waha_url"]).strip().rstrip("/")
        if c.get("waha_session"):
            session = str(c["waha_session"]).strip()
        if c.get("waha_chat_ids") is not None:
            chats = [str(x).strip() for x in c["waha_chat_ids"] if str(x).strip()]
        if c.get("waha_api_key"):
            api_key = str(c["waha_api_key"]).strip()
    except Exception:
        pass

    if override_url and override_url.strip():
        url = override_url.strip().rstrip("/")
    if override_session and override_session.strip():
        session = override_session.strip()
    if override_chats is not None:
        chats = [str(x).strip() for x in override_chats if str(x).strip()]
    if override_api_key and override_api_key.strip() and override_api_key.strip() != "__KEEP__":
        api_key = override_api_key.strip()

    norm_chats = [c for c in (_normalize_waha_chat_id(x) for x in chats) if c]
    return enabled, url, session or "default", norm_chats, api_key


def _waha_headers(api_key: str, json_ct: bool = False) -> dict[str, str]:
    h = {"Accept": "application/json"}
    if json_ct:
        h["Content-Type"] = "application/json"
    if api_key:
        h["X-Api-Key"] = api_key
    return h


def _send_telegram(text: str, timeout: float = 3.0) -> bool:
    enabled, token, chats = _resolve_telegram()
    if not enabled or not token or not chats:
        return False
    any_ok = False
    for chat in chats:
        try:
            r = httpx.post(
                f"https://api.telegram.org/bot{token}/sendMessage",
                json={"chat_id": chat, "text": text},
                timeout=timeout,
            )
            if r.status_code == 200:
                any_ok = True
            else:
                log.warning("telegram returned HTTP %s for chat %s", r.status_code, chat)
        except Exception as e:
            log.warning("telegram failed: %s", type(e).__name__)
    return any_ok


def _send_waha(
    text: str,
    timeout: float = 5.0,
    url: str | None = None,
    session: str | None = None,
    chats_override: list[str] | None = None,
    api_key: str | None = None,
    force: bool = False,
) -> tuple[bool, str]:
    enabled, w_url, w_sess, w_chats, w_key = _resolve_waha(url, session, chats_override, api_key)
    if not force and not enabled:
        return False, "WhatsApp alerts are disabled in settings."
    if not w_url:
        return False, "WAHA server URL is not configured."
    if not w_chats:
        return False, "Add at least one WhatsApp recipient number or chatId."
    headers = _waha_headers(w_key, json_ct=True)
    sent_to: list[str] = []
    last_err = ""
    for chat in w_chats:
        try:
            r = httpx.post(
                f"{w_url}/api/sendText",
                headers=headers,
                json={"session": w_sess, "chatId": chat, "text": text},
                timeout=timeout,
            )
            if 200 <= r.status_code < 300:
                sent_to.append(chat)
            else:
                last_err = f"WAHA returned HTTP {r.status_code}"
        except Exception as e:
            log.warning("waha failed: %s", type(e).__name__)
            last_err = f"Failed to reach WAHA: {type(e).__name__}"
    if sent_to:
        return True, f"WhatsApp message sent to {', '.join(sent_to)}."
    return False, last_err or "Failed to send WhatsApp message."


def waha_status(url_override: str | None = None, session_override: str | None = None, key_override: str | None = None) -> dict[str, Any]:
    enabled, w_url, w_sess, _, w_key = _resolve_waha(url_override, session_override, None, key_override)
    if not w_url:
        return {"configured": False, "enabled": enabled, "status": "unconfigured", "session": w_sess, "qr": None, "me": None}
    headers = _waha_headers(w_key)
    try:
        r = httpx.get(f"{w_url}/api/sessions/{w_sess}", headers=headers, timeout=10.0)
        if r.status_code == 404:
            return {"configured": True, "enabled": enabled, "status": "STOPPED", "session": w_sess, "qr": None, "me": None}
        if not (200 <= r.status_code < 300):
            return {"configured": True, "enabled": enabled, "status": f"HTTP {r.status_code}", "session": w_sess, "qr": None, "me": None}
        data = r.json()
        st = str(data.get("status") or "UNKNOWN")
        me = data.get("me")
        qr_data_uri = None
        if st == "SCAN_QR_CODE":
            try:
                qr_resp = httpx.get(f"{w_url}/api/{w_sess}/auth/qr", headers=headers, timeout=10.0)
                if 200 <= qr_resp.status_code < 300:
                    qd = qr_resp.json()
                    if isinstance(qd, dict) and qd.get("data"):
                        mime = qd.get("mimetype") or "image/png"
                        qr_data_uri = f"data:{mime};base64,{qd['data']}"
            except Exception:
                pass
        return {"configured": True, "enabled": enabled, "status": st, "session": w_sess, "qr": qr_data_uri, "me": me}
    except Exception as e:
        return {"configured": True, "enabled": enabled, "status": "UNREACHABLE", "session": w_sess, "qr": None, "me": None, "detail": type(e).__name__}


def waha_connect(url_override: str | None = None, session_override: str | None = None, key_override: str | None = None) -> dict[str, Any]:
    import time

    _, w_url, w_sess, _, w_key = _resolve_waha(url_override, session_override, None, key_override)
    if not w_url:
        return {"configured": False, "status": "unconfigured", "detail": "WAHA server URL is not configured."}
    headers = _waha_headers(w_key, json_ct=True)
    try:
        r = httpx.post(
            f"{w_url}/api/sessions",
            headers=headers,
            json={"name": w_sess, "start": True, "config": {"noweb": {"store": {"enabled": True, "fullSync": False}}}},
            timeout=25.0,
        )
        if r.status_code in (409, 422):
            httpx.post(f"{w_url}/api/sessions/{w_sess}/restart", headers=headers, timeout=25.0)
    except Exception as e:
        return {"configured": True, "status": "UNREACHABLE", "session": w_sess, "detail": f"Could not reach WAHA: {type(e).__name__}"}
    st = waha_status(w_url, w_sess, w_key)
    if st.get("status") == "STARTING":
        time.sleep(2.0)
        st = waha_status(w_url, w_sess, w_key)
    return st


def waha_disconnect(url_override: str | None = None, session_override: str | None = None, key_override: str | None = None) -> dict[str, Any]:
    _, w_url, w_sess, _, w_key = _resolve_waha(url_override, session_override, None, key_override)
    if not w_url:
        return {"configured": False, "status": "unconfigured"}
    headers = _waha_headers(w_key)
    try:
        httpx.post(f"{w_url}/api/sessions/{w_sess}/logout", headers=headers, timeout=15.0)
    except Exception:
        pass
    return waha_status(w_url, w_sess, w_key)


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
    chat_ids_override: list[str] | None = None,
    telegram_bot_token: str | None = None,
    waha_url: str | None = None,
    waha_session: str | None = None,
    waha_api_key: str | None = None,
) -> tuple[bool, str]:
    if channel == "waha":
        return _send_waha(
            "Vigil test alert: WhatsApp notifications via WAHA are active.",
            timeout=10.0,
            url=waha_url,
            session=waha_session,
            chats_override=chat_ids_override,
            api_key=waha_api_key,
            force=True,
        )

    enabled, token, chats = _resolve_telegram(chat_ids_override, telegram_bot_token)
    if not enabled and not chat_ids_override:
        return False, "Telegram alerts are disabled in settings."
    if not token:
        return False, "Telegram Bot Token is not configured."
    if not chats:
        return False, "Add at least one Telegram Chat ID."
    sent_to: list[str] = []
    last_err = ""
    for chat in chats:
        try:
            r = httpx.post(
                f"https://api.telegram.org/bot{token}/sendMessage",
                json={"chat_id": chat, "text": "Vigil test alert: supervisor notifications are active."},
                timeout=6.0,
            )
            if r.status_code == 200:
                sent_to.append(chat)
            else:
                last_err = f"Telegram returned HTTP {r.status_code}"
        except Exception as e:
            last_err = f"Failed to reach Telegram: {type(e).__name__}"
    if sent_to:
        return True, f"Test alert sent to Telegram chat {', '.join(sent_to)}."
    return False, last_err or "Failed to send Telegram test alert."
