"""Language detection: 'ur' (Urdu script), 'roman_ur' (Latin Urdu), 'en'."""
from __future__ import annotations

import re

ROMAN_UR_WORDS = {
    "hai", "hain", "nahi", "nahin", "nai", "bohat", "bahut", "boht", "raha", "rahi",
    "rahe", "kya", "kaise", "kese", "kyun", "kyon", "garam", "thanda", "awaaz", "awaz",
    "aawaz", "mein", "main", "ho", "hoti", "hota", "se", "ki", "ka", "ke", "ko", "aur",
    "chal", "chalti", "chalta", "band", "kharab", "ye", "yeh", "wo", "woh", "is", "isko",
    "karo", "karna", "kare", "kar", "karen", "karein", "ab", "abhi", "pehle", "baad",
    "tez", "dhima", "shor", "hil", "hilti", "hilta", "jal", "bijli", "pani", "tel",
    "mushkil", "masla", "theek", "sahi", "kaam", "lag", "lagta", "lagti", "aa", "ata",
    "aati", "gaya", "gayi", "gaye", "tha", "thi", "chahiye", "kab", "kahan", "kitna",
    "mujhe", "hum", "aap", "tum", "mera", "meri", "humari", "wala", "wali", "sakta",
    "sakti", "sakte", "bataiye", "batao", "btao", "karun", "nikal", "ruk", "rukti",
    "rukta", "dhuan", "jhatka", "bearing",
}
# 'bearing' is a neutral loanword; keep it out of the scoring set below.
_NEUTRAL = {"bearing", "is", "ho", "main", "ab", "aa", "kar", "se"}
_STRONG = ROMAN_UR_WORDS - _NEUTRAL


def _ratio_arabic(text: str) -> float:
    letters = [c for c in text if c.isalpha()]
    if not letters:
        return 0.0
    ar = sum(1 for c in letters if "؀" <= c <= "ۿ" or "ݐ" <= c <= "ݿ")
    return ar / len(letters)


def heuristic(text: str) -> tuple[str, bool]:
    """Return (language, confident)."""
    if _ratio_arabic(text) > 0.5:
        return "ur", True
    words = re.findall(r"[a-zA-Z']+", text.lower())
    if not words:
        return "en", False
    strong = sum(1 for w in words if w in _STRONG)
    weak = sum(1 for w in words if w in _NEUTRAL)
    score = strong + 0.3 * weak
    if strong >= 2 or (strong >= 1 and strong / len(words) >= 0.25):
        return "roman_ur", True
    if strong == 0 and weak == 0:
        return "en", True
    if score >= 1:
        return "roman_ur", False
    return "en", len(words) >= 3 and strong == 0


def detect_language(text: str, use_llm: bool = True) -> str:
    lang, confident = heuristic(text)
    if confident or not use_llm:
        return lang
    try:
        from . import llm
        out, _ = llm.generate(
            "Classify the language of this text. Reply with exactly one token: "
            "'en' (English), 'ur' (Urdu in Arabic script) or 'roman_ur' (Urdu written "
            f"in Latin letters).\n\nText: {text}", max_tokens=8)
        out = out.strip().lower().strip("'\" .")
        if out in ("en", "ur", "roman_ur"):
            return out
    except Exception:
        pass
    return lang
