"""
Tests for the avatar generation stage — perception CanonicalHuman → GLB via the
Avatar Engine, inside the pipeline framework. Runs without a GPU (mock provider);
a real provider is a config swap.
"""
from __future__ import annotations

import struct

import pytest

from avatar_engine import build_engine
from pipeline import TwinPipelineContext
from pipeline.avatar_stage import AvatarGenerationStage, build_avatar_pipeline
from pipeline.stage import StageError, StageStatus

GLB_MAGIC = 0x46546C67


def mock_engine(tmp_path):
    return build_engine(default="mock", output_root=str(tmp_path))


def human():
    return {"heightCm": 178, "bodyShape": {"shoulderWidthCm": 46}}


def test_stage_generates_glb_from_canonical_human(tmp_path):
    ctx = TwinPipelineContext(job={"twinId": "t1"})
    ctx.human = human()
    result = AvatarGenerationStage(engine=mock_engine(tmp_path)).run(ctx)

    assert result.status == StageStatus.OK
    assert result.outputs["avatarProvider"] == "mock"  # runner merges outputs → artifacts
    avatar = ctx.get_artifact("avatar")
    assert avatar["provider_name"] == "mock"
    with open(avatar["glb_path"], "rb") as f:
        assert struct.unpack("<I", f.read(4))[0] == GLB_MAGIC  # real binary glTF


def test_stage_without_human_fails_gracefully(tmp_path):
    ctx = TwinPipelineContext(job={})
    with pytest.raises(StageError):
        AvatarGenerationStage(engine=mock_engine(tmp_path)).run(ctx)


def test_full_avatar_pipeline_photo_to_glb(tmp_path):
    # Perception (mock) → CanonicalHuman → Avatar Engine → GLB, end to end.
    pipeline = build_avatar_pipeline(engine=mock_engine(tmp_path))
    assert pipeline.stage_names()[-1] == "exporting"  # last stage is avatar generation
    ctx = TwinPipelineContext(job={"twinId": "t9", "heightCm": 180, "imageRefs": []})
    outcome = pipeline.run(ctx)

    assert outcome.status == "ready"
    assert ctx.human["heightCm"] == 180
    avatar = ctx.get_artifact("avatar")
    assert avatar["provider_name"] == "mock"
    with open(avatar["glb_path"], "rb") as f:
        assert struct.unpack("<I", f.read(4))[0] == GLB_MAGIC


def test_default_engine_degrades_to_mock_off_gpu(tmp_path):
    # No injected engine → build_engine() default is hunyuan3d (unavailable here) →
    # degrades to mock, still producing a real GLB. Proves config-driven + graceful.
    ctx = TwinPipelineContext(job={"twinId": "t2"})
    ctx.human = human()
    import os

    os.environ["AVATAR_OUTPUT_ROOT"] = str(tmp_path)
    result = AvatarGenerationStage().run(ctx)
    assert result.status == StageStatus.OK
    assert ctx.get_artifact("avatar")["provider_name"] == "mock"
