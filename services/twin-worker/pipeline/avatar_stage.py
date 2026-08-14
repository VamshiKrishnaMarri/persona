"""
Avatar generation as the final pipeline stage — the `…RTMPose → Hunyuan3D → GLB`
tail of the vision pipeline.

This replaces the mock `exporting` slot: once perception has produced the
`CanonicalHuman`, this stage hands it (plus the subject image the job references) to
the **Avatar Engine**, which runs the configured provider and returns a GLB. The
pipeline now ends by producing a real avatar asset, not a placeholder.

It depends only on `avatar_engine` (a sibling package) — the engine owns provider
selection, so which model runs is a config choice (`AVATAR_PROVIDER`), never code.
Off-GPU it degrades to the mock provider, so the flow is exercisable everywhere.
"""
from __future__ import annotations

from typing import Any

from avatar_engine import AvatarInput, build_engine

from .context import TwinPipelineContext
from .stage import Stage, StageError, StageResult


def _subject_image(job: dict[str, Any]) -> str | None:
    """The subject photo the avatar is generated from (front view preferred)."""
    refs = job.get("imageRefs") or []
    front = next((r for r in refs if isinstance(r, dict) and r.get("view") == "front"), None)
    for ref in ([front] if front else []) + [r for r in refs if isinstance(r, dict)]:
        path = ref.get("localPath") or ref.get("storageKey")
        if path:
            return path
    return None


class AvatarGenerationStage(Stage):
    """Turns the CanonicalHuman into a GLB via the Avatar Engine (fills `exporting`)."""

    name = "exporting"

    def __init__(self, engine: Any = None) -> None:
        self._engine = engine  # inject for tests; else built from config

    def run(self, ctx: TwinPipelineContext) -> StageResult:
        if ctx.human is None:
            raise StageError("no CanonicalHuman to build an avatar from", retryable=False)
        engine = self._engine or build_engine()
        result = engine.generate(
            AvatarInput(canonical_human=ctx.human, subject_image_path=_subject_image(ctx.job)),
        )
        ctx.set_artifact("avatar", result.as_dict())
        return StageResult.ok(
            outputs={"avatarGlb": result.glb_path, "avatarProvider": result.provider_name},
            note=f"avatar via {result.provider_name} ({result.model_version})",
        )


def build_avatar_pipeline(*, engine: Any = None, **model_kwargs):
    """The full vision pipeline: perception models → CanonicalHuman → Avatar Engine → GLB.

    `model_kwargs` pass through to the perception providers (e.g. `force_fallback=True`);
    `engine` overrides the Avatar Engine (tests inject a mock-default engine)."""
    from .models import build_model_pipeline

    pipeline = build_model_pipeline(**model_kwargs)
    pipeline.replace("exporting", AvatarGenerationStage(engine=engine))
    return pipeline
