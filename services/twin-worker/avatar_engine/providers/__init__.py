"""Avatar providers. Add a new backend here and it's instantly selectable by the
engine — nothing else changes. Order defines display order, not priority (the
default is configuration-driven)."""
from __future__ import annotations

from ..provider import AvatarProvider
from .avatarsdk import AvatarSdkProvider
from .hunyuan3d import Hunyuan3DProvider
from .instantmesh import InstantMeshProvider
from .mock import MockAvatarProvider
from .pshuman import PSHumanProvider
from .trellis import TRELLISProvider
from .triposr import TripoSRProvider

__all__ = [
    "AvatarSdkProvider",
    "PSHumanProvider",
    "Hunyuan3DProvider",
    "InstantMeshProvider",
    "TRELLISProvider",
    "TripoSRProvider",
    "MockAvatarProvider",
    "default_providers",
]


def default_providers() -> list[AvatarProvider]:
    """Every provider Persona ships.
    - `avatarsdk` (hosted) is the only one that does **any selfie → full-body rigged
      avatar** — the actual product requirement.
    - `pshuman` is the OSS human-specific reconstructor; the rest are OSS image-to-3D.
    - `mock` is always last + always available so the engine degrades gracefully."""
    return [
        AvatarSdkProvider(),
        PSHumanProvider(),
        Hunyuan3DProvider(),
        InstantMeshProvider(),
        TRELLISProvider(),
        TripoSRProvider(),
        MockAvatarProvider(),
    ]
