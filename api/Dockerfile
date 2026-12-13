# Hugging Face Spaces (Docker SDK). Build context = repo root:
#   docker build -f api/Dockerfile .
FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 HF_HOME=/app/.hf
WORKDIR /app

COPY api/requirements.txt /app/api/requirements.txt
RUN pip install -r /app/api/requirements.txt

COPY _shared/ /app/_shared/
COPY ml/ /app/ml/
COPY agent/ /app/agent/
COPY api/ /app/api/
# data/sample is optional: the API falls back to synthetic data. Trailing wildcard keeps the build working if absent.
COPY data/sampl[e]/ /app/data/sample/

# Pre-download the embedding model and build the manual index at build time.
RUN python -m agent.ingest

RUN useradd -m user && chown -R user /app
USER user

EXPOSE 7860
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "7860"]
