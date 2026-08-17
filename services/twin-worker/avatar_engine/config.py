"""
Configuration-driven engine assembly. The default provider (and mock-fallback
policy) come from the environment so benchmarking, licensing, or quality decisions
change the active model via config — never code.

    AVATAR_PROVIDER      default provider name (default: avatarsdk)
    AVATAR_ALLOW_MOCK    degrade to mock when the default is unavailable (default: on)
    AVATAR_OUTPUT_ROOT   where per-generation working dirs are created
"""
from __future__ import annotations

import os

from .engine import AvatarEngine
from .providers import default_providers


def build_engine(**overrides) -> AvatarEngine:
    # avatarsdk = hosted full-body generation (the product requirement). Degrades to
    # mock when AVATARSDK_* creds are absent, so this is safe everywhere.
    default = os.environ.get("AVATAR_PROVIDER", "avatarsdk")
    allow_mock = os.environ.get("AVATAR_ALLOW_MOCK", "1").lower() not in ("0", "false", "no")
    output_root = os.environ.get("AVATAR_OUTPUT_ROOT", "./_avatars")
    return AvatarEngine(
        default_providers(),
        default=overrides.pop("default", default),
        allow_mock_fallback=overrides.pop("allow_mock_fallback", allow_mock),
        output_root=overrides.pop("output_root", output_root),
        **overrides,
    )
