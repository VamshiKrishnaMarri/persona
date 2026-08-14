"""Shared helpers for real (GPU) avatar providers."""
from __future__ import annotations

import os

from ..provider import AvatarInput, ProviderError


def require_subject_image(avatar_input: AvatarInput) -> str:
    """The subject RGB image an image-to-3D model renders from. Avatar is a pure
    output of CanonicalHuman, but the *geometry* comes from the subject photo the
    canonical human references — so a path must be present."""
    path = avatar_input.subject_image_path
    if not path or not os.path.exists(path):
        raise ProviderError(f"subject image required but not found: {path!r}")
    return path
