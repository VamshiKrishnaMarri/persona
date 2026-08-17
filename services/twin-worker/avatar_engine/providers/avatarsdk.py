"""
Avatar SDK (MetaPerson) provider — hosted: **any selfie → full-body rigged GLB**.

This is the one thing OSS reconstruction couldn't do (those give busts, wrong face).
Avatar SDK Cloud API (avatarsdk.com) *generates* a complete, rigged, dressable
full-body avatar from one photo — no GPU on our side.

Flow (verified against api.avatarsdk.com curl samples):
  1. OAuth2 client_credentials → access_token         POST /o/token/  (Basic auth)
  2. create Player                                      POST /players/
  3. create Avatar (pipeline=metaperson_2.0, full body) POST /avatars/  (multipart + photo)
  4. poll until status=Completed                        GET  /avatars/{code}/
  5. list exports → export code                         GET  /avatars/{code}/exports/
  6. download the GLB (a ZIP)                            GET  .../exports/{ec}/files/avatar/file/

Commercial: first avatar free, then per-avatar credits (no subscription). Set
`AVATARSDK_CLIENT_ID` + `AVATARSDK_CLIENT_SECRET` (dashboard: accounts.avatarsdk.com).
"""
from __future__ import annotations

import io
import json
import os
import time
import zipfile

from .._gpu import render_thumbnail
from ..provider import Availability, AvatarInput, AvatarProvider, ProviderError, ProviderOutput
from ._base import require_subject_image

BASE = os.environ.get("AVATARSDK_BASE", "https://api.avatarsdk.com")
PIPELINE = os.environ.get("AVATARSDK_PIPELINE", "metaperson_2.0")  # full-body realistic

# Computation + export params from the metaperson_2.0 curl sample (full body + GLB).
PARAMETERS = {"avatar_modifications": {"remove_smile": True, "remove_glasses": False}}
EXPORT_PARAMETERS = {
    "format": "glb", "lod": "LOD1", "embed": True, "finalize": True,
    "textures": {
        "list": ["Color", "Normal", "GltfMetallicRoughness", "BodyVisibilityMask", "HeadVisibilityMask"],
        "embed": True, "profile": "1K.png",
    },
    "avatar": {"list": [
        "AvatarBody", "AvatarEyelashes", "AvatarHead", "AvatarLeftCornea", "AvatarLeftEyeball",
        "AvatarRightCornea", "AvatarRightEyeball", "AvatarTeethLower", "AvatarTeethUpper",
    ]},
    "blendshapes": {"list": ["face_modifications", "body_shape", "mobile_51"]},
    "haircuts": {"list": ["HaircutGenerated"]},
    "outfits": {"list": ["LORI"]},
}


class AvatarSdkProvider(AvatarProvider):
    name = "avatarsdk"
    model_version = PIPELINE

    def availability(self) -> Availability:
        if not (os.environ.get("AVATARSDK_CLIENT_ID") and os.environ.get("AVATARSDK_CLIENT_SECRET")):
            return Availability(False, "AVATARSDK_CLIENT_ID/SECRET not set")
        try:
            import requests  # noqa: F401
        except Exception as exc:  # noqa: BLE001
            return Availability(False, f"requests not installed ({type(exc).__name__})")
        return Availability(True)

    def generate(self, avatar_input: AvatarInput, workdir: str) -> ProviderOutput:
        import requests

        photo = require_subject_image(avatar_input)
        gender = avatar_input.options.get("gender", "male")  # metaperson_2.0 subtype: male|female
        s = requests.Session()

        # 1. token
        tok = s.post(f"{BASE}/o/token/",
                     auth=(os.environ["AVATARSDK_CLIENT_ID"], os.environ["AVATARSDK_CLIENT_SECRET"]),
                     data={"grant_type": "client_credentials"}, timeout=30)
        _raise(tok, "auth")
        headers = {"Authorization": f"Bearer {tok.json()['access_token']}"}

        # 2. player (client access mode)
        pl = s.post(f"{BASE}/players/", headers=headers, data={"comment": "persona"}, timeout=30)
        _raise(pl, "create player")
        headers["X-PlayerUID"] = pl.json()["code"]

        # 3. create full-body avatar from the photo
        with open(photo, "rb") as fh:
            av = s.post(f"{BASE}/avatars/", headers=headers, timeout=120,
                        data={"pipeline": PIPELINE, "pipeline_subtype": gender,
                              "parameters": json.dumps(PARAMETERS),
                              "export_parameters": json.dumps(EXPORT_PARAMETERS)},
                        files={"photo": fh})
        _raise(av, "create avatar")
        code = av.json()["code"]

        # 4. poll until Completed
        deadline = time.time() + 600
        while time.time() < deadline:
            st = s.get(f"{BASE}/avatars/{code}/", headers=headers, timeout=30)
            _raise(st, "status")
            data = st.json()
            if data.get("status") == "Completed":
                break
            if data.get("status") == "Failed":
                raise ProviderError(f"avatarsdk avatar failed: {data}")
            time.sleep(5)
        else:
            raise ProviderError("avatarsdk generation timed out")

        # 5. export code
        ex = s.get(f"{BASE}/avatars/{code}/exports/", headers=headers, timeout=30)
        _raise(ex, "list exports")
        exports = ex.json()
        items = exports if isinstance(exports, list) else exports.get("results", exports.get("exports", []))
        export_code = items[0].get("code") if items else None
        if not export_code:
            raise ProviderError(f"avatarsdk no export available: {exports}")

        # 6. download GLB (delivered as a ZIP)
        dl = s.get(f"{BASE}/avatars/{code}/exports/{export_code}/files/avatar/file/",
                   headers=headers, timeout=180)
        _raise(dl, "download")
        glb = _extract_glb(dl.content, workdir)

        thumb = render_thumbnail(glb, os.path.join(workdir, "thumb.png"))
        warnings = [] if thumb else ["thumbnail unavailable (no offscreen renderer)"]
        return ProviderOutput(
            glb_path=glb,
            thumbnail_path=thumb,
            model_version=PIPELINE,
            warnings=warnings,
            metadata={"pipeline": PIPELINE, "avatarCode": code, "fullBody": True, "rigged": True},
        )


def _raise(resp, step: str) -> None:
    if resp.status_code >= 400:
        raise ProviderError(f"avatarsdk {step} failed: HTTP {resp.status_code} {resp.text[:300]}")


def _extract_glb(content: bytes, workdir: str) -> str:
    """The export downloads as a ZIP containing the GLB (textures embedded)."""
    out = os.path.join(workdir, "avatar.glb")
    try:
        z = zipfile.ZipFile(io.BytesIO(content))
        glbs = [n for n in z.namelist() if n.lower().endswith(".glb")]
        if glbs:
            with open(out, "wb") as f:
                f.write(z.read(glbs[0]))
            return out
    except zipfile.BadZipFile:
        pass
    with open(out, "wb") as f:  # not a zip — raw GLB bytes
        f.write(content)
    return out
