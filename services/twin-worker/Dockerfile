# Human Core twin-worker — self-hosted execution service (docs/0024 ADR-003).
# CPU-only today (mock stages). GPU base (nvidia/cuda) is a drop-in when real
# OSS models (BiRefNet/SCHP/RTMPose/Metric3D/Anny) are integrated.
FROM python:3.12-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .

ENV REDIS_URL=redis://redis:6379 \
    TWIN_QUEUE=twin-generate \
    ARTIFACT_DIR=/artifacts

# Default: run the BullMQ consumer. Override to `uvicorn app:app` for the HTTP surface.
CMD ["python", "worker.py"]
