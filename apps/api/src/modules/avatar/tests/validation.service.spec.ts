import { AvatarValidationService, type SourceImageFacts } from '../pipeline/validation.service';

const good: SourceImageFacts = {
  contentType: 'image/jpeg',
  width: 900,
  height: 1400,
  sizeBytes: 800_000,
  status: 'uploaded',
};

describe('AvatarValidationService', () => {
  const v = new AvatarValidationService();

  it('accepts two good full-length portrait photos', () => {
    const r = v.validate(good, good);
    expect(r.acceptable).toBe(true);
    expect(r.reasons).toHaveLength(0);
  });

  it('rejects a low-resolution photo with a helpful reason', () => {
    const r = v.validate({ ...good, width: 120, height: 160 }, good);
    expect(r.acceptable).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/low-resolution/i);
  });

  it('rejects a landscape photo (phone held sideways)', () => {
    const r = v.validate({ ...good, width: 1400, height: 900 }, good);
    expect(r.acceptable).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/landscape|upright/i);
  });

  it('rejects a photo that has not finished uploading', () => {
    const r = v.validate({ ...good, status: 'pending' }, good);
    expect(r.acceptable).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/uploading/i);
  });

  it('rejects a tiny/blurry file', () => {
    const r = v.validate(good, { ...good, sizeBytes: 4_000 });
    expect(r.acceptable).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/blurry|compressed/i);
  });

  it('labels which view failed', () => {
    const r = v.validate(good, { ...good, width: 100, height: 120 });
    expect(r.reasons.join(' ')).toMatch(/Side/);
  });
});
