import { createPublicKey, verify } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import type { BridgeRequest } from '@ciel/shared/bridge';

const mock = vi.hoisted(() => ({ dir: '', fetch: vi.fn(), enroll: vi.fn(), relay: vi.fn() }));
vi.mock('electron', () => ({
  app: { getPath: () => mock.dir, getVersion: () => 'test' },
  net: { fetch: mock.fetch }, protocol: { handle: vi.fn() },
  safeStorage: { isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'keychain',
    encryptString: (s: string) => Buffer.from(s), decryptString: (b: Buffer) => b.toString() },
}));
vi.mock('./connect/addonRelay', () => ({
  enrollPhoneAddon: mock.enroll, requestPhoneAddon: mock.relay,
}));

it('persists a separate PC key and plays without the phone after restart', async () => {
  mock.dir = mkdtempSync(join(tmpdir(), 'ciel-enrollment-'));
  vi.stubGlobal('__PAIR_AUTH_URL__', 'https://addon-auth.ciel.party');
  let publicKey: ReturnType<typeof createPublicKey> | null = null;
  mock.fetch.mockImplementation(async (address: string, init?: RequestInit) => {
    if (address.endsWith('/v1/challenge')) return Response.json({ challenge: 'a'.repeat(43), serverTime: Date.now() });
    const headers = new Headers(init?.headers);
    expect(headers.get('X-Ciel-Token')).toBe('signed.token.value');
    expect(headers.get('X-Ciel-Proof')).toMatch(/^v1\.\d+\.[\w-]+$/);
    return Response.json({ tracks: [{ id: 'song' }] });
  });
  mock.enroll.mockImplementation(async (_peer: string, request: any) => {
    publicKey = createPublicKey({ key: request.publicKey, format: 'jwk' });
    expect(verify('sha256', Buffer.from('ciel-pair-session/v1\n' + request.challenge),
      { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(request.signature, 'base64url'))).toBe(true);
    const payload = Buffer.from(JSON.stringify({ sub: request.childId, cnf: { jwk: request.publicKey } })).toString('base64url');
    return { token: 'signed.' + payload + '.value', expiresAt: Date.now() + 3600000 };
  });
  try {
    const first = await import('./addons');
    await first.enrollFromPhone('phone');
    expect(mock.enroll).toHaveBeenCalledOnce();
    mock.relay.mockResolvedValue(null);
    vi.resetModules();
    const restarted = await import('./addons');
    restarted.serveAddonMedia('https://ciel.test');
    mock.fetch.mockImplementation(async (_url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      const proof = headers.get('X-Ciel-Proof')!;
      const [, timestamp, signature] = proof.split('.');
      const token = headers.get('X-Ciel-Token')!;
      const { createHash } = await import('node:crypto');
      const hash = createHash('sha256').update(token).digest('base64url');
      expect(verify('sha256', Buffer.from('ciel-addon-proof/v1\nhires.ciel.party\n' + timestamp + '\n' + hash),
        { key: publicKey!, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature!, 'base64url'))).toBe(true);
      return Response.json({ tracks: [] });
    });
    const result = await restarted.handleAddonRequest({ id: 'test', method: 'addon.fetch',
      params: { url: 'https://hires.ciel.party/search?q=music', auth: true } } as BridgeRequest);
    expect(result.ok).toBe(true);
    expect(mock.relay).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    rmSync(mock.dir, { recursive: true, force: true });
  }
});
