"""LLM client: Gemini primary, Groq fallback. Keys come from the repo .env only."""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

GROQ_MODEL = "llama-3.3-70b-versatile"
WHISPER_MODEL = "whisper-large-v3-turbo"
WHISPER_URDU_MODEL = "whisper-large-v3"  # slower, better Urdu
_clients: dict = {}


GEMINI_FALLBACKS = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite"]
GROQ_FALLBACKS = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"]
_dead: set[str] = set()  # models that returned not-found/unsupported this process


def gemini_model() -> str:
    return os.getenv("GEMINI_MODEL") or "gemini-2.5-flash"


def _chain(first: str, fallbacks: list[str]) -> list[str]:
    seen, out = set(), []
    for m in [first] + fallbacks:
        if m not in seen and m not in _dead:
            seen.add(m)
            out.append(m)
    return out or [first]


def _is_gone(e: Exception) -> bool:
    msg = f"{type(e).__name__} {e}".lower()
    return "404" in msg or "not found" in msg or "notfound" in msg or "decommission" in msg


def _gemini(prompt: str, system: str | None, json_mode: bool, max_tokens: int,
            temperature: float) -> str:
    from google import genai
    from google.genai import types
    key = os.getenv("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("GEMINI_API_KEY missing")
    if "gemini" not in _clients:
        _clients["gemini"] = genai.Client(api_key=key)
    base = dict(system_instruction=system, temperature=temperature,
                max_output_tokens=max_tokens,
                http_options=types.HttpOptions(timeout=45000))
    if json_mode:
        base["response_mime_type"] = "application/json"
    last: Exception = RuntimeError("no model")
    for model in _chain(gemini_model(), GEMINI_FALLBACKS):
        for thinking_off in (True, False):
            kw = dict(base)
            if thinking_off:
                kw["thinking_config"] = types.ThinkingConfig(thinking_budget=0)
            try:
                resp = _clients["gemini"].models.generate_content(
                    model=model, contents=prompt, config=types.GenerateContentConfig(**kw))
                if resp.text:
                    return resp.text
                last = RuntimeError("empty Gemini response")
                break
            except Exception as e:
                last = e
                if _is_gone(e):
                    _dead.add(model)
                    break
                if thinking_off and ("400" in str(e) or "think" in str(e).lower()):
                    continue  # retry without the thinking config
                raise
    raise last


def groq_client():
    from groq import Groq
    key = os.getenv("GROQ_API_KEY")
    if not key:
        raise RuntimeError("GROQ_API_KEY missing")
    if "groq" not in _clients:
        _clients["groq"] = Groq(api_key=key, timeout=45)
    return _clients["groq"]


def _groq(prompt: str, system: str | None, json_mode: bool, max_tokens: int,
          temperature: float) -> str:
    msgs = ([{"role": "system", "content": system}] if system else []) + \
           [{"role": "user", "content": prompt}]
    last: Exception = RuntimeError("no model")
    for model in _chain(GROQ_MODEL, GROQ_FALLBACKS):
        kwargs = dict(model=model, messages=msgs, temperature=temperature,
                      max_tokens=max_tokens)
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}
        try:
            text = groq_client().chat.completions.create(**kwargs).choices[0].message.content
            if text:
                return text
            last = RuntimeError("empty Groq response")
        except Exception as e:
            last = e
            if _is_gone(e):
                _dead.add(model)
                continue
            raise
    raise last


def generate(prompt: str, system: str | None = None, json_mode: bool = False,
             max_tokens: int = 2048, temperature: float = 0.2) -> tuple[str, str]:
    """Return (text, provider). Gemini first; any error -> Groq."""
    errors = []
    for name, fn in (("gemini", _gemini), ("groq", _groq)):
        try:
            return fn(prompt, system, json_mode, max_tokens, temperature), name
        except Exception as e:  # rate limit, network, auth, empty ...
            errors.append(f"{name}: {type(e).__name__}")
    raise RuntimeError("all LLM providers failed (" + "; ".join(errors) + ")")
