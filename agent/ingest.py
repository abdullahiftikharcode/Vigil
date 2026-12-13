"""Manual ingestion: PDF -> page-aware chunks -> multilingual embeddings -> index on disk.

Index lives in agent/index/ (gitignored): embeddings.npy + meta.json.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
MANUALS = HERE / "manuals"
INDEX = HERE / "index"
MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"
CHUNK_CHARS = 700
OVERLAP = 120
MIN_PAGE_CHARS = 60

_model = None
_cache: dict = {}


def norm(text: str) -> str:
    """Whitespace-normalise (shared with check.py so snippets match page text)."""
    return re.sub(r"\s+", " ", text or "").strip()


def get_model():
    global _model
    if _model is None:
        from sentence_transformers import SentenceTransformer
        _model = SentenceTransformer(MODEL_NAME)
    return _model


def embed(texts: list[str]) -> np.ndarray:
    vecs = get_model().encode(texts, batch_size=32, normalize_embeddings=True,
                              show_progress_bar=False)
    return np.asarray(vecs, dtype=np.float32)


def split_page(text: str) -> list[str]:
    """Split one normalised page into ~CHUNK_CHARS windows with overlap.

    Every chunk is an exact substring of the page text.
    """
    out, start, n = [], 0, len(text)
    while start < n:
        end = min(start + CHUNK_CHARS, n)
        if end < n:  # prefer a sentence/space boundary in the last 150 chars
            window = text[start:end]
            cut = max(window.rfind(". "), window.rfind("; "))
            if cut < CHUNK_CHARS - 150:
                cut = window.rfind(" ")
            if cut > CHUNK_CHARS // 2:
                end = start + cut + 1
        chunk = text[start:end].strip()
        if len(chunk) >= 40:
            out.append(chunk)
        if end >= n:
            break
        start = max(end - OVERLAP, start + 1)
    return out


def read_pdf_pages(path: Path) -> list[str]:
    import pymupdf as fitz
    with fitz.open(path) as doc:
        return [norm(page.get_text()) for page in doc]


def _signature() -> list[dict]:
    return [{"name": p.name, "size": p.stat().st_size}
            for p in sorted(MANUALS.glob("*.pdf"))]


def build_index() -> dict:
    chunks = []
    for pdf in sorted(MANUALS.glob("*.pdf")):
        for i, page_text in enumerate(read_pdf_pages(pdf), start=1):
            if len(page_text) < MIN_PAGE_CHARS:
                continue
            for c in split_page(page_text):
                chunks.append({"source": pdf.name, "page": i, "text": c})
    if not chunks:
        raise RuntimeError(f"no extractable text in PDFs under {MANUALS}")
    vecs = embed([c["text"] for c in chunks])
    INDEX.mkdir(exist_ok=True)
    np.save(INDEX / "embeddings.npy", vecs)
    (INDEX / "meta.json").write_text(
        json.dumps({"model": MODEL_NAME, "signature": _signature(), "chunks": chunks},
                   ensure_ascii=False), encoding="utf-8")
    _cache.clear()
    return {"chunks": len(chunks)}


def load_index() -> tuple[np.ndarray, list[dict]]:
    if "vecs" in _cache:
        return _cache["vecs"], _cache["chunks"]
    meta_path, emb_path = INDEX / "meta.json", INDEX / "embeddings.npy"
    meta = None
    if meta_path.exists() and emb_path.exists():
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        if meta.get("signature") != _signature() or meta.get("model") != MODEL_NAME:
            meta = None
    if meta is None:
        build_index()
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
    _cache["vecs"] = np.load(emb_path)
    _cache["chunks"] = meta["chunks"]
    return _cache["vecs"], _cache["chunks"]


def search(queries: str | list[str], k: int = 5) -> list[dict]:
    """Cosine top-k over all queries (max score per chunk). Returns chunk dicts + score."""
    if isinstance(queries, str):
        queries = [queries]
    queries = [q for q in queries if q and q.strip()]
    if not queries:
        return []
    vecs, chunks = load_index()
    sims = (embed(queries) @ vecs.T).max(axis=0)
    top = np.argsort(-sims)[:k]
    return [{**chunks[i], "score": float(sims[i])} for i in top]


if __name__ == "__main__":
    print(build_index())
