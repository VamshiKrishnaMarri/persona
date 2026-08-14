"""
Avatar Engine — the provider contract + the uniform result object.

Every avatar provider (Hunyuan3D, InstantMesh, TRELLIS, TripoSR, …) implements the
SAME `AvatarProvider` interface and, through the engine, yields the SAME
`AvatarResult` shape. Swapping providers never changes anything downstream — the
application depends on the engine, never on a model. Full contract: AVATAR_PROVIDER_SPEC.md.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import asdict, dataclass, field
from typing import Any


@dataclass
class Availability:
    """Whether a provider can actually run here; `reason` explains a `False`."""

    ok: bool
    reason: str = ""


@dataclass
class AvatarInput:
    """What the engine hands a provider.

    Avatar is a pure OUTPUT of CanonicalHuman: `canonical_human` is the source of
    truth; `subject_image_path` is one of its referenced assets (the consented /
    segmented subject photo) that an image-to-3D model renders from. Providers must
    NOT reconstruct or re-measure the body — they read what CanonicalHuman already
    established (identity, pose) and generate geometry.
    """

    canonical_human: dict[str, Any]
    subject_image_path: str | None = None
    options: dict[str, Any] = field(default_factory=dict)


@dataclass
class ProviderOutput:
    """What a provider's `generate()` returns. The engine wraps this into an
    `AvatarResult`, stamping provider identity + timing + GPU uniformly so the final
    object is identical across providers."""

    glb_path: str
    preview_path: str | None = None
    thumbnail_path: str | None = None
    model_version: str | None = None
    warnings: list[str] = field(default_factory=list)
    metadata: dict[str, Any] = field(default_factory=dict)


@dataclass
class AvatarResult:
    """The uniform object EVERY provider produces (assembled by the engine)."""

    glb_path: str
    preview_path: str | None
    thumbnail_path: str | None
    provider_name: str
    model_version: str
    generation_time_s: float
    gpu_memory_gb: float | None
    warnings: list[str]
    metadata: dict[str, Any]

    def as_dict(self) -> dict[str, Any]:
        return asdict(self)


class ProviderError(Exception):
    """A provider failed to generate (expected, surfaced — never a raw crash)."""


class ProviderUnavailable(ProviderError):
    """The provider's deps / weights / GPU are not present in this environment."""


class AvatarProvider(ABC):
    """A single avatar-generation backend.

    Lifecycle the engine drives: `availability()` → `load()` (lazy, once) →
    `generate()` → (optional) `unload()`. Heavy imports (torch, the model libs) MUST
    stay inside these methods so importing a provider class never needs the GPU stack.
    Providers do the model work; the engine owns selection, timing, GPU measurement,
    and error wrapping — so all providers stay simple and produce identical output.
    """

    name: str = "provider"
    model_version: str = "unknown"

    @abstractmethod
    def availability(self) -> Availability:
        """Can this provider run here? (deps + weights + device present)."""

    def load(self) -> None:
        """Build + warm the model. Default no-op; providers cache on `self`."""

    @abstractmethod
    def generate(self, avatar_input: AvatarInput, workdir: str) -> ProviderOutput:
        """Generate a GLB (+ optional preview/thumbnail) into `workdir`.

        Raise `ProviderError` for an expected failure; the engine records it.
        """

    def unload(self) -> None:
        """Release GPU memory. Default no-op."""
