"""
AvatarEngine — the core abstraction. It owns provider selection and exposes a
single `generate()` API; the application depends on the engine, never on a model.

The engine wraps each provider call with uniform benchmarking (wall-clock + peak
GPU) and error handling, then assembles the identical `AvatarResult` regardless of
which provider ran. Provider selection is configuration-driven (see config.py).
"""
from __future__ import annotations

import os
import uuid

from ._gpu import gpu_peak_gb, gpu_reset_peak
from .provider import (
    AvatarInput,
    AvatarProvider,
    AvatarResult,
    ProviderError,
    ProviderOutput,
    ProviderUnavailable,
)


class AvatarEngine:
    """Owns the provider registry, the (config-driven) default, and generation."""

    def __init__(
        self,
        providers: list[AvatarProvider],
        *,
        default: str,
        allow_mock_fallback: bool = True,
        output_root: str = "./_avatars",
    ) -> None:
        self._providers: dict[str, AvatarProvider] = {}
        for p in providers:
            if p.name in self._providers:
                raise ValueError(f"duplicate provider name: {p.name!r}")
            self._providers[p.name] = p
        if default not in self._providers:
            raise ValueError(f"default provider {default!r} not registered ({self.list_providers()})")
        self._default = default
        self._allow_mock_fallback = allow_mock_fallback
        self._output_root = output_root

    # --- introspection ---
    def list_providers(self) -> list[str]:
        return list(self._providers)

    @property
    def default_provider(self) -> str:
        return self._default

    def availability(self) -> dict[str, bool]:
        """Which providers can actually run here right now."""
        return {name: p.availability().ok for name, p in self._providers.items()}

    def select(self, provider: str | None = None) -> AvatarProvider:
        name = provider or self._default
        if name not in self._providers:
            raise ValueError(f"unknown provider {name!r} ({self.list_providers()})")
        return self._providers[name]

    # --- generation ---
    def generate(
        self,
        avatar_input: AvatarInput,
        *,
        provider: str | None = None,
        workdir: str | None = None,
    ) -> AvatarResult:
        """Generate an avatar with the selected (or default) provider.

        Degrades to the `mock` provider when the selection is unavailable and
        `allow_mock_fallback` is set — recording a warning so it's never silent.
        Raises `ProviderUnavailable` when nothing can run and no fallback is allowed.
        """
        chosen = self.select(provider)
        warnings: list[str] = []

        avail = chosen.availability()
        if not avail.ok:
            fallback = self._providers.get("mock")
            if self._allow_mock_fallback and fallback is not None and chosen.name != "mock":
                warnings.append(f"{chosen.name} unavailable ({avail.reason}); degraded to mock")
                chosen = fallback
            else:
                raise ProviderUnavailable(f"{chosen.name} unavailable: {avail.reason}")

        workdir = workdir or os.path.join(self._output_root, uuid.uuid4().hex)
        os.makedirs(workdir, exist_ok=True)

        try:
            chosen.load()
        except Exception as exc:  # noqa: BLE001 — load failure is a provider error
            raise ProviderError(f"{chosen.name} load failed: {type(exc).__name__}: {exc}") from exc

        gpu_reset_peak()
        import time

        started = time.perf_counter()
        try:
            output = chosen.generate(avatar_input, workdir)
        except ProviderError:
            raise
        except Exception as exc:  # noqa: BLE001 — wrap any bug so callers get a typed error
            raise ProviderError(f"{chosen.name} generate failed: {type(exc).__name__}: {exc}") from exc
        elapsed = round(time.perf_counter() - started, 3)
        gpu = gpu_peak_gb()

        return self._assemble(chosen, output, elapsed, gpu, warnings)

    def _assemble(
        self,
        provider: AvatarProvider,
        output: ProviderOutput,
        elapsed: float,
        gpu: float | None,
        warnings: list[str],
    ) -> AvatarResult:
        if not output.glb_path or not os.path.exists(output.glb_path):
            raise ProviderError(f"{provider.name} produced no GLB at {output.glb_path!r}")
        return AvatarResult(
            glb_path=output.glb_path,
            preview_path=output.preview_path,
            thumbnail_path=output.thumbnail_path,
            provider_name=provider.name,
            model_version=output.model_version or provider.model_version,
            generation_time_s=elapsed,
            gpu_memory_gb=gpu,
            warnings=warnings + list(output.warnings),
            metadata=output.metadata,
        )
