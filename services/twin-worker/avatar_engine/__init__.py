"""
Persona Avatar Engine — the core avatar-generation abstraction.

The application depends on `AvatarEngine`, never on any individual model. Providers
(Hunyuan3D default; InstantMesh / TRELLIS / TripoSR supported) implement one contract
and, through the engine, produce one uniform `AvatarResult`. The default provider is
configuration-driven, so a model swap is a config change, not a code change.

    from avatar_engine import build_engine, AvatarInput
    engine = build_engine()                 # AVATAR_PROVIDER selects the default
    result = engine.generate(AvatarInput(canonical_human, subject_image_path))

See AVATAR_PROVIDER_SPEC.md for the provider contract and BENCHMARK_RESULTS.md for
recorded performance.
"""
from __future__ import annotations

from .config import build_engine
from .engine import AvatarEngine
from .provider import (
    Availability,
    AvatarInput,
    AvatarProvider,
    AvatarResult,
    ProviderError,
    ProviderOutput,
    ProviderUnavailable,
)
from .providers import (
    AvatarSdkProvider,
    Hunyuan3DProvider,
    InstantMeshProvider,
    MockAvatarProvider,
    PSHumanProvider,
    TRELLISProvider,
    TripoSRProvider,
    default_providers,
)

__all__ = [
    "AvatarEngine",
    "build_engine",
    "AvatarInput",
    "AvatarResult",
    "AvatarProvider",
    "ProviderOutput",
    "Availability",
    "ProviderError",
    "ProviderUnavailable",
    "default_providers",
    "AvatarSdkProvider",
    "PSHumanProvider",
    "Hunyuan3DProvider",
    "InstantMeshProvider",
    "TRELLISProvider",
    "TripoSRProvider",
    "MockAvatarProvider",
]
