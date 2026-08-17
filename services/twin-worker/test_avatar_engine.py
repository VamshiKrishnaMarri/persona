"""
Avatar Engine tests — the provider contract, config-driven selection, uniform
output, graceful degradation, and error handling. Runs WITHOUT a GPU: the real
providers report unavailable here and the engine degrades to the mock, which
produces a real placeholder GLB. Weight-backed provider output is validated on
Lightning AI (Phase 2/4).
"""
from __future__ import annotations

import struct

import pytest

from avatar_engine import (
    AvatarEngine,
    AvatarInput,
    AvatarResult,
    AvatarSdkProvider,
    Hunyuan3DProvider,
    InstantMeshProvider,
    MockAvatarProvider,
    ProviderError,
    ProviderOutput,
    ProviderUnavailable,
    PSHumanProvider,
    TRELLISProvider,
    TripoSRProvider,
    build_engine,
)
from avatar_engine.provider import AvatarProvider, Availability

GLB_MAGIC = 0x46546C67

REAL_PROVIDERS = [AvatarSdkProvider, PSHumanProvider, Hunyuan3DProvider, InstantMeshProvider, TRELLISProvider, TripoSRProvider]
RESULT_FIELDS = {
    "glb_path", "preview_path", "thumbnail_path", "provider_name", "model_version",
    "generation_time_s", "gpu_memory_gb", "warnings", "metadata",
}


def human(**over):
    ch = {"heightCm": 178, "bodyShape": {"shoulderWidthCm": 46}}
    ch.update(over)
    return AvatarInput(canonical_human=ch)


def engine(**kw) -> AvatarEngine:
    from avatar_engine.providers import default_providers

    kw.setdefault("default", "mock")
    kw.setdefault("output_root", "./_avatars_test")
    return AvatarEngine(default_providers(), **kw)


# --- provider contract conformance ------------------------------------------
def test_every_provider_implements_the_contract():
    for cls in REAL_PROVIDERS + [MockAvatarProvider]:
        p: AvatarProvider = cls()
        assert isinstance(p.name, str) and p.name
        assert isinstance(p.model_version, str)
        assert isinstance(p.availability(), Availability)
        assert hasattr(p, "generate") and hasattr(p, "load")


def test_real_providers_report_unavailable_without_gpu():
    for cls in REAL_PROVIDERS:
        avail = cls().availability()
        assert avail.ok is False and avail.reason  # torch/CUDA/weights absent here


# --- engine registry + selection --------------------------------------------
def test_engine_lists_all_providers_and_default():
    e = engine()
    assert set(e.list_providers()) == {"avatarsdk", "pshuman", "hunyuan3d", "instantmesh", "trellis", "triposr", "mock"}
    assert e.default_provider == "mock"


def test_duplicate_provider_name_rejected():
    with pytest.raises(ValueError):
        AvatarEngine([MockAvatarProvider(), MockAvatarProvider()], default="mock")


def test_unknown_default_rejected():
    with pytest.raises(ValueError):
        AvatarEngine([MockAvatarProvider()], default="nope")


def test_select_unknown_provider_raises():
    with pytest.raises(ValueError):
        engine().select("does_not_exist")


# --- config-driven default ---------------------------------------------------
def test_build_engine_default_is_avatarsdk():
    assert build_engine().default_provider == "avatarsdk"


def test_build_engine_default_is_config_driven(monkeypatch):
    monkeypatch.setenv("AVATAR_PROVIDER", "trellis")
    assert build_engine().default_provider == "trellis"


# --- generation with the mock (real GLB, uniform result) --------------------
def test_generate_with_mock_produces_valid_glb_and_uniform_result(tmp_path):
    e = engine(output_root=str(tmp_path))
    result = e.generate(human(), provider="mock")
    assert isinstance(result, AvatarResult)
    assert set(result.as_dict()) == RESULT_FIELDS  # identical shape guaranteed
    assert result.provider_name == "mock"
    assert result.model_version == "mock@1"
    assert result.generation_time_s >= 0
    with open(result.glb_path, "rb") as f:
        assert struct.unpack("<I", f.read(4))[0] == GLB_MAGIC  # a real binary glTF


# --- graceful degradation ---------------------------------------------------
def test_unavailable_default_degrades_to_mock_with_warning(tmp_path):
    # Default is the real Hunyuan3D (unavailable here) + mock fallback allowed.
    e = engine(default="hunyuan3d", allow_mock_fallback=True, output_root=str(tmp_path))
    result = e.generate(human())
    assert result.provider_name == "mock"  # degraded
    assert any("hunyuan3d unavailable" in w for w in result.warnings)


def test_unavailable_without_fallback_raises(tmp_path):
    e = engine(default="hunyuan3d", allow_mock_fallback=False, output_root=str(tmp_path))
    with pytest.raises(ProviderUnavailable):
        e.generate(human())


# --- uniform assembly from any provider output ------------------------------
def test_engine_assembles_identical_result_from_any_provider(tmp_path):
    class FakeProvider(AvatarProvider):
        name = "fake"
        model_version = "fake@9"

        def availability(self):
            return Availability(True)

        def generate(self, avatar_input, workdir):
            from avatar_engine._gpu import write_box_glb
            import os

            glb = write_box_glb(os.path.join(workdir, "avatar.glb"))
            return ProviderOutput(glb_path=glb, warnings=["note"], metadata={"k": "v"})

    e = AvatarEngine([FakeProvider(), MockAvatarProvider()], default="fake", output_root=str(tmp_path))
    result = e.generate(human())
    assert set(result.as_dict()) == RESULT_FIELDS
    assert result.provider_name == "fake" and result.model_version == "fake@9"
    assert "note" in result.warnings and result.metadata == {"k": "v"}


# --- error handling ---------------------------------------------------------
def test_provider_returning_no_glb_raises(tmp_path):
    class BrokenProvider(AvatarProvider):
        name = "broken"

        def availability(self):
            return Availability(True)

        def generate(self, avatar_input, workdir):
            return ProviderOutput(glb_path="/nonexistent/avatar.glb")

    e = AvatarEngine([BrokenProvider(), MockAvatarProvider()], default="broken", output_root=str(tmp_path))
    with pytest.raises(ProviderError):
        e.generate(human())


def test_provider_exception_wrapped_as_provider_error(tmp_path):
    class ExplodingProvider(AvatarProvider):
        name = "boom"

        def availability(self):
            return Availability(True)

        def generate(self, avatar_input, workdir):
            raise RuntimeError("kaboom")

    e = AvatarEngine([ExplodingProvider(), MockAvatarProvider()], default="boom", output_root=str(tmp_path))
    with pytest.raises(ProviderError) as ei:
        e.generate(human())
    assert "kaboom" in str(ei.value)
