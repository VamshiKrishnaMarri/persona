import { Injectable } from '@nestjs/common';
import sharp from 'sharp';
import type { AvatarMeshSpec, RasterSize, SpecRasterizer } from '../interfaces/avatar.interfaces';

/**
 * Default {@link SpecRasterizer} — composes a premium SVG (body silhouette sized
 * from the spec + caption) and rasterizes it to a PNG at the requested size with
 * sharp. Pure rendering: it reads the spec's geometry/material only; it never
 * touches human data or any model. A future GL/offscreen renderer implements the
 * same interface and swaps in behind `SPEC_RASTERIZER` with no other change.
 */
@Injectable()
export class SvgSpecRasterizer implements SpecRasterizer {
  async rasterize(spec: AvatarMeshSpec, size: RasterSize): Promise<Buffer> {
    const svg = silhouetteSvg(spec, 640, 800);
    return sharp(Buffer.from(svg))
      .resize({ width: size.width, height: size.height, fit: 'inside' })
      .png()
      .toBuffer();
  }
}

/** Body proportions map to the silhouette so the preview reflects the spec. */
function silhouetteSvg(spec: AvatarMeshSpec, w: number, h: number): string {
  const torsoW = Math.round(90 + (spec.widthM - 0.28) * 220); // wider shoulders → wider torso
  return `
  <svg width="${String(w)}" height="${String(h)}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#1C1A18"/><stop offset="1" stop-color="#0B0B0D"/>
      </linearGradient>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#E8CC8E"/><stop offset="1" stop-color="${spec.material.baseColorHex}"/>
      </linearGradient>
    </defs>
    <rect width="${String(w)}" height="${String(h)}" fill="url(#bg)"/>
    <g fill="url(#g)" opacity="0.92" transform="translate(${String(w / 2)},150)">
      <circle cx="0" cy="0" r="52"/>
      <rect x="${String(-torsoW / 2)}" y="70" width="${String(torsoW)}" height="230" rx="60"/>
      <rect x="-64" y="290" width="52" height="300" rx="26"/>
      <rect x="12" y="290" width="52" height="300" rx="26"/>
    </g>
    <text x="${String(w / 2)}" y="700" text-anchor="middle" fill="#F5F3EE" font-family="sans-serif" font-size="30" font-weight="600">Your Avatar</text>
    <text x="${String(w / 2)}" y="740" text-anchor="middle" fill="#A7A39B" font-family="sans-serif" font-size="20">${spec.caption}</text>
  </svg>`;
}
