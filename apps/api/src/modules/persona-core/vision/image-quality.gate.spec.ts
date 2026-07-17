import { ImageQualityGate } from './image-quality.gate';

describe('ImageQualityGate', () => {
  const gate = new ImageQualityGate();
  const ok = {
    contentType: 'image/jpeg',
    sizeBytes: 200_000,
    width: 800,
    height: 1000,
    status: 'uploaded',
  };

  it('accepts a usable image', () => {
    expect(gate.assess(ok)).toEqual({ acceptable: true, reasons: [] });
  });

  it('rejects bytes not yet confirmed uploaded', () => {
    const r = gate.assess({ ...ok, status: 'pending' });
    expect(r.acceptable).toBe(false);
    expect(r.reasons.join(' ')).toContain('uploaded');
  });

  it('rejects an unsupported content type', () => {
    expect(gate.assess({ ...ok, contentType: 'application/pdf' }).acceptable).toBe(false);
  });

  it('rejects a too-small image', () => {
    expect(gate.assess({ ...ok, sizeBytes: 100 }).acceptable).toBe(false);
  });

  it('rejects low resolution', () => {
    expect(gate.assess({ ...ok, width: 100, height: 100 }).acceptable).toBe(false);
  });

  it('rejects an implausible aspect ratio', () => {
    expect(gate.assess({ ...ok, width: 4000, height: 300 }).acceptable).toBe(false);
  });

  it('does not fail on missing dimensions (metadata-only gate)', () => {
    expect(gate.assess({ ...ok, width: null, height: null }).acceptable).toBe(true);
  });
});
