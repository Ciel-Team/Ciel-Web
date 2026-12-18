import { expect, it, vi } from 'vitest';
import type { BridgeRequest } from '@ciel/shared/bridge';
import type { ConnectSnapshot } from '@ciel/shared/connect';

vi.mock('electron', () => ({
  app: { getPath: () => '', getVersion: () => 'test' }, net: { fetch: vi.fn() }, protocol: { handle: vi.fn() },
  safeStorage: { isEncryptionAvailable: () => false, getSelectedStorageBackend: () => 'basic_text' },
}));

it('uses the connected phone for protected requests without a desktop pairing code', async () => {
  vi.stubGlobal('__PAIR_AUTH_URL__', 'https://addon-auth.ciel.party');
  try {
    const { AddonRelay, setAddonRelay } = await import('./addonRelay');
    const relay = new AddonRelay({
      snapshot: () => ({ devices: [{ id: 'phone', connected: true, addonRelayVersion: 1,
        addons: [{ url: 'https://hires.ciel.party', name: 'Hi-Res', relayEnabled: true }] }] }) as ConnectSnapshot,
      send: (peer, message) => {
        if (message.t !== 'addonRelayRequest') return false;
        queueMicrotask(() => relay.receive(peer, { t: 'addonRelayResponse', id: message.id, status: 200,
          body: '{"tracks":[]}', contentType: 'application/json' }));
        return true;
      },
    });
    setAddonRelay(relay);
    const { handleAddonRequest } = await import('../addons');
    const call = (method: string, params: object) => handleAddonRequest({ id: 'test', method, params } as BridgeRequest);
    const result = await call('addon.fetch', { url: 'https://hires.ciel.party/search?q=music', auth: true });
    expect(result).toMatchObject({ ok: true, result: { status: 200, body: '{"tracks":[]}', authed: true } });
    expect(await call('addon.checkAuth', { url: 'https://hires.ciel.party' }))
      .toMatchObject({ ok: true, result: { verified: true } });
  } finally { vi.unstubAllGlobals(); }
});
