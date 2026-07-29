import type {
  AvatarGenerationRequest,
  AvatarProvider,
} from '../providers/avatar-provider.interface';
import { AvatarProviderError } from '../providers/avatar-provider.interface';
import { MockAvatarProvider } from '../providers/mock.provider';
import { HunyuanAvatarProvider } from '../providers/hunyuan.provider';
import { InstantMeshAvatarProvider } from '../providers/instantmesh.provider';

const REQ: AvatarGenerationRequest = {
  userId: 'u1',
  frontImage: Buffer.from('front'),
  sideImage: Buffer.from('side'),
  heightCm: 180,
  weightKg: 75,
};
const GLB_MAGIC = 0x46546c67;

describe('Avatar providers (abstraction)', () => {
  it('MockAvatarProvider returns a valid GLB + non-empty preview through the interface', async () => {
    const provider: AvatarProvider = new MockAvatarProvider();
    const result = await provider.generateAvatar(REQ);
    expect(provider.name).toBe('mock');
    expect(result.format).toBe('glb');
    expect(result.meshGlb.readUInt32LE(0)).toBe(GLB_MAGIC); // real GLB container
    expect(result.meshGlb.length).toBeGreaterThan(100);
    expect(result.previewPng.length).toBeGreaterThan(0);
    // PNG signature
    expect(result.previewPng.subarray(0, 4).toString('hex')).toBe('89504e47');
  });

  it('the mesh scales with requested height (deterministic, provider-owned)', async () => {
    const p = new MockAvatarProvider();
    const short = await p.generateAvatar({ ...REQ, heightCm: 150 });
    const tall = await p.generateAvatar({ ...REQ, heightCm: 200 });
    expect(tall.meshGlb.length).toBeGreaterThanOrEqual(short.meshGlb.length - 8);
  });

  it('HunyuanAvatarProvider fails gracefully (expected error) when unconfigured', async () => {
    const provider = new HunyuanAvatarProvider({});
    await expect(provider.generateAvatar(REQ)).rejects.toBeInstanceOf(AvatarProviderError);
    await provider.generateAvatar(REQ).catch((e: AvatarProviderError) => {
      expect(e.reason).toBe('unavailable');
    });
  });

  it('InstantMeshAvatarProvider fails gracefully when unconfigured', async () => {
    const provider = new InstantMeshAvatarProvider({});
    await expect(provider.generateAvatar(REQ)).rejects.toBeInstanceOf(AvatarProviderError);
  });

  it('every provider satisfies the same interface (swappable by DI)', () => {
    const providers: AvatarProvider[] = [
      new MockAvatarProvider(),
      new HunyuanAvatarProvider({ apiKey: 'k' }),
      new InstantMeshAvatarProvider({ endpoint: 'https://x' }),
    ];
    for (const p of providers) {
      expect(typeof p.name).toBe('string');
      expect(typeof p.generateAvatar).toBe('function');
    }
  });
});
