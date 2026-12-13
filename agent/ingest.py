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
CUSTOM_MANUALS = HERE.parent / "api" / "data" / "manuals"
CUSTOM_INDEX = HERE.parent / "api" / "data" / "manual_index"
MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"
CHUNK_CHARS = 700
OVERLAP = 120
MIN_PAGE_CHARS = 60
MAX_PDF_BYTES = 20 * 1024 * 1024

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


def _custom_pdfs() -> list[Path]:
    if not CUSTOM_MANUALS.exists():
        return []
    return sorted(CUSTOM_MANUALS.glob("*.pdf"))


def _all_pdfs() -> list[tuple[Path, bool]]:
    builtin = [(p, True) for p in sorted(MANUALS.glob("*.pdf"))]
    custom = [(p, False) for p in _custom_pdfs()]
    return builtin + custom


def _active_index_dir() -> Path:
    return CUSTOM_INDEX if _custom_pdfs() else INDEX


def _signature() -> list[dict]:
    return [{"name": p.name, "size": p.stat().st_size, "builtin": bi}
            for p, bi in _all_pdfs()]


def build_index(target_dir: Path | None = None) -> dict:
    chunks = []
    for pdf, _ in _all_pdfs():
        for i, page_text in enumerate(read_pdf_pages(pdf), start=1):
            if len(page_text) < MIN_PAGE_CHARS:
                continue
            for c in split_page(page_text):
                chunks.append({"source": pdf.name, "page": i, "text": c})
    if not chunks:
        raise RuntimeError(f"no extractable text in PDFs under {MANUALS}")
    vecs = embed([c["text"] for c in chunks])
    idx_dir = target_dir or _active_index_dir()
    idx_dir.mkdir(parents=True, exist_ok=True)
    np.save(idx_dir / "embeddings.npy", vecs)
    (idx_dir / "meta.json").write_text(
        json.dumps({"model": MODEL_NAME, "signature": _signature(), "chunks": chunks},
                   ensure_ascii=False), encoding="utf-8")
    _cache.clear()
    return {"chunks": len(chunks)}


def load_index() -> tuple[np.ndarray, list[dict]]:
    idx_dir = _active_index_dir()
    if _cache.get("dir") == str(idx_dir) and "vecs" in _cache:
        return _cache["vecs"], _cache["chunks"]
    meta_path, emb_path = idx_dir / "meta.json", idx_dir / "embeddings.npy"
    meta = None
    if meta_path.exists() and emb_path.exists():
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        if meta.get("signature") != _signature() or meta.get("model") != MODEL_NAME:
            meta = None
    if meta is None:
        build_index(idx_dir)
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
    _cache["dir"] = str(idx_dir)
    _cache["vecs"] = np.load(emb_path)
    _cache["chunks"] = meta["chunks"]
    return _cache["vecs"], _cache["chunks"]


def list_manuals() -> list[dict]:
    _, chunks = load_index()
    counts: dict[str, int] = {}
    pages: dict[str, set[int]] = {}
    for c in chunks:
        src = str(c.get("source", ""))
        counts[src] = counts.get(src, 0) + 1
        pages.setdefault(src, set()).add(int(c.get("page", 1)))
    out = []
    for pdf, builtin in _all_pdfs():
        out.append({
            "name": pdf.name,
            "size_kb": round(pdf.stat().st_size / 1024, 1),
            "pages": len(pages.get(pdf.name, set())),
            "chunks": counts.get(pdf.name, 0),
            "builtin": builtin,
        })
    return out


def add_manual(filename: str, data: bytes) -> dict:
    safe_name = Path(filename or "manual.pdf").name.strip()
    if not safe_name.lower().endswith(".pdf"):
        raise ValueError("Only PDF files (.pdf) are supported.")
    if not data:
        raise ValueError("Uploaded PDF is empty.")
    if len(data) > MAX_PDF_BYTES:
        raise ValueError("PDF exceeds the 20 MB limit.")
    if any(p.name == safe_name for p in MANUALS.glob("*.pdf")):
        raise ValueError(f"'{safe_name}' matches a built-in manual name; rename the file and try again.")

    import pymupdf as fitz
    try:
        with fitz.open(stream=data, filetype="pdf") as doc:
            page_count = len(doc)
            extracted = [norm(page.get_text()) for page in doc]
    except Exception as e:
        raise ValueError(f"Could not read PDF: {e}")

    new_chunks = 0
    for txt in extracted:
        if len(txt) >= MIN_PAGE_CHARS:
            new_chunks += len(split_page(txt))
    if new_chunks == 0:
        raise ValueError("No extractable text found in PDF (scanned image PDFs without OCR cannot be indexed).")

    CUSTOM_MANUALS.mkdir(parents=True, exist_ok=True)
    dest = CUSTOM_MANUALS / safe_name
    dest.write_bytes(data)
    try:
        info = build_index(CUSTOM_INDEX)
    except Exception:
        dest.unlink(missing_ok=True)
        raise
    return {
        "name": safe_name,
        "pages": page_count,
        "chunks_added": new_chunks,
        "total_chunks": info["chunks"],
    }


def remove_manual(name: str) -> bool:
    safe_name = Path(name or "").name
    if not safe_name or not CUSTOM_MANUALS.exists():
        return False
    target = CUSTOM_MANUALS / safe_name
    if not target.exists():
        return False
    target.unlink()
    _cache.clear()
    if _custom_pdfs():
        build_index(CUSTOM_INDEX)
    else:
        for f in ("meta.json", "embeddings.npy"):
            (CUSTOM_INDEX / f).unlink(missing_ok=True)
    return True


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
