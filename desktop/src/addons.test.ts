import { expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, rmdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPublicKey, verify } from 'node:crypto';
import type { BridgeRequest } from '@ciel/shared/bridge';

const mock = vi.hoisted(() => ({ dir: '', fetch: vi.fn() }));
vi.mock('electron', () => ({
  app: { getPath: () => mock.dir, getVersion: () => 'test' },
  net: { fetch: mock.fetch },
  protocol: { handle: vi.fn() },
  safeStorage: {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'keychain',
    encryptString: (s: string) => Buffer.from(s),
    decryptString: (b: Buffer) => b.toString(),
  },
}));

it('keeps the existing pairing when a replacement code is rejected', async () => {
  mock.dir = mkdtempSync(join(tmpdir(), 'ciel-addon-test-'));
  vi.stubGlobal('__PAIR_AUTH_URL__', 'https://addon-auth.ciel.party');
  mock.fetch.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/v1/challenge')) return Response.json({ challenge: 'challenge', serverTime: Date.now() });
    const body = JSON.parse(String(init?.body));
    const key = createPublicKey({ key: body.publicKey, format: 'jwk' });
    const valid = verify('sha256', Buffer.from('ciel-pair-session/v1\n' + body.challenge),
      { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(body.signature, 'base64url'));
    if (!valid || body.code !== 'A'.repeat(25)) return Response.json({ message: 'Invalid code' }, { status: 401 });
    return Response.json({ token: 'test-token', expiresAt: Date.now() + 3600000 });
  });
  try {
    const { handleAddonRequest } = await import('./addons');
    const pair = (code: string) => handleAddonRequest({ id: 'test', method: 'addon.pair', params: { code } } as BridgeRequest);
    expect((await pair('A'.repeat(25))).ok).toBe(true);
    const file = join(mock.dir, 'ciel-addons.json');
    const before = readFileSync(file, 'utf8');
    expect((await pair('B'.repeat(25))).ok).toBe(false);
    expect(readFileSync(file, 'utf8')).toBe(before);
    const check = await handleAddonRequest({ id: 'check', method: 'addon.checkAuth', params: { url: 'https://hires.ciel.party' } } as BridgeRequest);
    expect(check.ok).toBe(true);
  } finally {
    vi.unstubAllGlobals();
    for (const name of ['ciel-addons.json', 'ciel-addons.json.tmp']) {
      const file = join(mock.dir, name);
      if (existsSync(file)) rmSync(file);
    }
    rmdirSync(mock.dir);
  }
});
