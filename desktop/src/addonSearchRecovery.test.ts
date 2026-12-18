import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import type { BridgeRequest } from '@ciel/shared/bridge';

const mocks = vi.hoisted(() => ({ dir: '', fetch: vi.fn(), relay: vi.fn() }));
vi.mock('electron', () => ({
  app: { getPath: () => mocks.dir, getVersion: () => 'test' },
  net: { fetch: mocks.fetch }, protocol: { handle: vi.fn() },
  safeStorage: { isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'keychain',
    encryptString: (s: string) => Buffer.from(s), decryptString: (b: Buffer) => b.toString() },
}));
vi.mock('./connect/addonRelay', () => ({ requestPhoneAddon: mocks.relay }));

it('recovers a protected search through the connected phone when the desktop cannot reach the addon', async () => {
  mocks.dir = mkdtempSync(join(tmpdir(), 'ciel-search-recovery-'));
  vi.stubGlobal('__PAIR_AUTH_URL__', 'https://addon-auth.ciel.party');
  vi.stubEnv('CIEL_ADDON_PAIR_CODE', 'A'.repeat(25));
  mocks.fetch.mockImplementation(async (url: string) => {
    if (url.endsWith('/v1/challenge')) return Response.json({ challenge: 'challenge', serverTime: Date.now() });
    if (url.endsWith('/v1/pair')) return Response.json({ token: 'token', expiresAt: Date.now() + 3600000 });
    throw new Error('desktop network unavailable');
  });
  mocks.relay.mockResolvedValue({ status: 200, body: '{"tracks":[{"id":"1","title":"Yellow"}]}', contentType: 'application/json' });
  try {
    const { handleAddonRequest } = await import('./addons');
    const result = await handleAddonRequest({ id: 'search', method: 'addon.fetch',
      params: { url: 'https://hires.ciel.party/search?q=Yellow', auth: true } } as BridgeRequest);
    expect(result).toMatchObject({ ok: true, result: { status: 200, body: '{"tracks":[{"id":"1","title":"Yellow"}]}' } });
  } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); rmSync(mocks.dir, { recursive: true, force: true }); }
});

it('recovers search when the desktop could not read the manifest and has not learned auth is required', async () => {
  mocks.dir = mkdtempSync(join(tmpdir(), 'ciel-search-no-manifest-'));
  vi.stubGlobal('__PAIR_AUTH_URL__', 'https://addon-auth.ciel.party');
  mocks.fetch.mockRejectedValue(new Error('desktop network unavailable'));
  mocks.relay.mockResolvedValue({ status: 200, body: '{"tracks":[{"id":"1","title":"Yellow"}]}', contentType: 'application/json' });
  try {
    const { handleAddonRequest } = await import('./addons');
    const result = await handleAddonRequest({ id: 'search', method: 'addon.fetch',
      params: { url: 'https://hires.ciel.party/search?q=Yellow', auth: false } } as BridgeRequest);
    expect(result).toMatchObject({ ok: true, result: { status: 200, body: '{"tracks":[{"id":"1","title":"Yellow"}]}' } });
  } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); rmSync(mocks.dir, { recursive: true, force: true }); }
});
