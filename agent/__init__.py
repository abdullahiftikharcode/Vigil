"""Vigil agent: manual RAG answers, work-order steps, voice transcription.

Heavy imports (torch, sentence-transformers, LLM SDKs) happen on first call.
"""


def answer(message, machine=None, history=None):
    from . import core
    return core.answer(message, machine, history or [])


def make_work_order_steps(machine, problem=None):
    from . import core
    return core.make_work_order_steps(machine, problem)


def transcribe(audio_bytes, filename="audio.webm", language=None):
    from . import core
    return core.transcribe(audio_bytes, filename, language=language)


__all__ = ["answer", "make_work_order_steps", "transcribe"]
