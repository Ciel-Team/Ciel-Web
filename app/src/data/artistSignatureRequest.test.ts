import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getBridge: vi.fn(), lyricsGet: vi.fn() }));
vi.mock('@/extension/bridge', () => ({ getBridge: mocks.getBridge }));
vi.mock('@/lyrics/http', () => ({ lyricsGet: mocks.lyricsGet }));
import { checkSignatureHealth, DEFAULT_SIGNATURE_API_URL, fetchArtistSignature } from './artistSignature';

describe('artist signature requests', () => {
  beforeEach(() => vi.resetAllMocks());

  it('requests the official service through the authenticated bridge', async () => {
    const call = vi.fn().mockResolvedValue({ status: 200, body: '{"signatures":[]}' });
    mocks.getBridge.mockReturnValue({ call });
    await expect(fetchArtistSignature('The Beatles', DEFAULT_SIGNATURE_API_URL)).resolves.toBeNull();
    expect(call).toHaveBeenCalledWith('addon.fetch', {
      url: 'https://signature.ciel.party/v1/signatures?artist=The%20Beatles', auth: true,
    }, { timeoutMs: 60_000 });
    expect(mocks.lyricsGet).not.toHaveBeenCalled();
  });

  it('reports missing desktop pairing and leaves custom services available', async () => {
    await expect(fetchArtistSignature('Artist', DEFAULT_SIGNATURE_API_URL)).rejects.toThrow('paired Ciel desktop app');
    await expect(checkSignatureHealth(DEFAULT_SIGNATURE_API_URL)).resolves.toBe(false);
    mocks.lyricsGet.mockResolvedValue('{"signatures":[]}');
    await expect(fetchArtistSignature('Artist', 'https://custom.example')).resolves.toBeNull();
    expect(mocks.lyricsGet).toHaveBeenCalledWith('https://custom.example/v1/signatures?artist=Artist', { patient: true });
  });
});
