"""
FastAPI surface for the twin-worker — health + the synchronous body-estimate
endpoint the Node `AnnyBodyModelProvider` calls (docs/0024). The queue consumer
(worker.py) is the primary path for full generation; this HTTP surface serves
the per-stage body-model swap and liveness checks. Mock today.
"""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI
from pydantic import BaseModel

from stages import build_canonical_human

app = FastAPI(title="Persona Human Core — twin-worker", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "twin-worker"}


class BodyEstimateRequest(BaseModel):
    canonicalHuman: dict[str, Any]
    topology: str = "soma"  # never "smplx" (non-commercial)


@app.post("/body/estimate")
def body_estimate(req: BodyEstimateRequest) -> dict[str, Any]:
    """Return a provider-agnostic body (shapeParams + refined measurements).

    Mirrors AnnyBodyModelProvider.normalize() on the Node side. Real Anny fits
    the parametric body here; the mock echoes canonical measurements.
    """
    human = req.canonicalHuman
    return {
        "modelVersion": "anny-mock@1",
        "meshRef": None,
        "shapeParams": {
            "height": human.get("heightCm", 0),
            "shoulderWidth": (human.get("bodyShape") or {}).get("shoulderWidthCm", 0),
        },
        "refinedMeasurements": human.get("estimatedMeasurements", {}),
    }
