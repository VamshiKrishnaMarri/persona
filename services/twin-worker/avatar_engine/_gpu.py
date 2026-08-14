"""
Shared helpers for avatar providers: device detection, GPU-memory measurement, a
stdlib GLB writer (for the mock provider / placeholders), and a best-effort
thumbnail renderer. No hard dependency on torch — everything degrades gracefully.
"""
from __future__ import annotations

import json
import struct
from typing import Any


def torch_device(prefer: str | None = None) -> tuple[bool, str]:
    """Best available torch device, or (False, reason) when torch is absent."""
    try:
        import torch
    except Exception as exc:  # noqa: BLE001
        return False, f"torch unavailable ({type(exc).__name__})"
    if prefer:
        return True, prefer
    if torch.cuda.is_available():
        return True, "cuda"
    mps = getattr(getattr(torch, "backends", None), "mps", None)
    if mps is not None and mps.is_available():
        return True, "mps"
    return True, "cpu"


def gpu_reset_peak() -> None:
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.reset_peak_memory_stats()
            torch.cuda.synchronize()
    except Exception:  # noqa: BLE001
        pass


def gpu_peak_gb() -> float | None:
    """Peak CUDA memory since the last reset, in GB, or None if no CUDA."""
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.synchronize()
            return round(torch.cuda.max_memory_allocated() / 1e9, 3)
    except Exception:  # noqa: BLE001
        pass
    return None


def write_box_glb(path: str, hx: float = 0.25, hy: float = 0.9, hz: float = 0.15) -> str:
    """Write a minimal valid binary glTF box (stdlib only) — used by the mock
    provider and as a placeholder so the pipeline always yields a real .glb."""
    positions = [
        -hx, -hy, -hz, hx, -hy, -hz, hx, hy, -hz, -hx, hy, -hz,
        -hx, -hy, hz, hx, -hy, hz, hx, hy, hz, -hx, hy, hz,
    ]
    indices = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 3, 7, 0, 7, 4,
               1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 0, 4, 5, 0, 5, 1]
    pos_bytes = struct.pack(f"<{len(positions)}f", *positions)
    idx_bytes = struct.pack(f"<{len(indices)}H", *indices)
    bin_blob = pos_bytes + idx_bytes

    gltf: dict[str, Any] = {
        "asset": {"version": "2.0", "generator": "persona-avatar-engine"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0}, "indices": 1}]}],
        "buffers": [{"byteLength": len(bin_blob)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": 0, "byteLength": len(pos_bytes), "target": 34962},
            {"buffer": 0, "byteOffset": len(pos_bytes), "byteLength": len(idx_bytes), "target": 34963},
        ],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": 8, "type": "VEC3",
             "min": [-hx, -hy, -hz], "max": [hx, hy, hz]},
            {"bufferView": 1, "componentType": 5123, "count": len(indices), "type": "SCALAR"},
        ],
    }

    def _pad(buf: bytes, fill: int) -> bytes:
        rem = len(buf) % 4
        return buf if rem == 0 else buf + bytes([fill]) * (4 - rem)

    json_chunk = _pad(json.dumps(gltf).encode("utf-8"), 0x20)
    bin_chunk = _pad(bin_blob, 0x00)
    total = 12 + 8 + len(json_chunk) + 8 + len(bin_chunk)
    out = bytearray()
    out += struct.pack("<III", 0x46546C67, 2, total)          # header: "glTF", v2, length
    out += struct.pack("<II", len(json_chunk), 0x4E4F534A)     # JSON chunk header
    out += json_chunk
    out += struct.pack("<II", len(bin_chunk), 0x004E4942)      # BIN chunk header
    out += bin_chunk
    with open(path, "wb") as f:
        f.write(out)
    return path


def render_thumbnail(glb_path: str, out_path: str, size: int = 256) -> str | None:
    """Best-effort GLB → PNG thumbnail via trimesh (offscreen). Returns None (no
    raise) when the renderer isn't available — the caller records a warning."""
    try:
        import trimesh

        scene = trimesh.load(glb_path)
        png = scene.scene().save_image(resolution=(size, size)) if hasattr(scene, "scene") else None
        if png:
            with open(out_path, "wb") as f:
                f.write(png)
            return out_path
    except Exception:  # noqa: BLE001 — offscreen GL often unavailable; degrade quietly
        return None
    return None
