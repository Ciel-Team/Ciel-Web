import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';

const storage = vi.hoisted(() => ({ dir: '' }));
vi.mock('electron', () => ({
  app: { getPath: () => storage.dir },
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (s: string) => Buffer.from(s),
    decryptString: (b: Buffer) => b.toString(),
  },
}));
vi.mock('bonjour-service', () => ({
  default: class {
    find() { return { on() {}, stop() {} }; }
    publish() { return { stop() {} }; }
    destroy() {}
  },
}));

import { LinkManager } from './manager';

describe('Link over the local network', () => {
  it('pairs, controls playback and shares a library in both directions', async () => {
    storage.dir = mkdtempSync(join(tmpdir(), 'ciel-link-test-'));
    const calls: string[] = [];
    const receiver = new LinkManager(async (path, body) => {
      calls.push(path);
      if (path === '/now') return { playing: true };
      if (path === '/library.json') return { playlists: [{ id: 'liked', songs: [] }] };
      return { received: body };
    });
    const sender = new LinkManager(async (path, body) => path === '/library.json'
      ? { playlists: [{ id: 'liked', songs: ['sender'] }] } : { received: body });
    try {
      const pairing = (await receiver.openPairing()).pairing!;
      const paired = await sender.pair('127.0.0.1', pairing.port, pairing.code);
      const peer = paired.devices[0]!;
      const senderId = receiver.snapshot().devices[0]!.id;
      expect(await receiver.call(senderId, 'GET', '/now')).toEqual({ received: null });
      expect(await sender.call(peer.id, 'GET', '/now')).toEqual({ playing: true });
      expect(await sender.call(peer.id, 'POST', '/control', { action: 'next' })).toEqual({ received: { action: 'next' } });
      await expect(sender.call(peer.id, 'GET', '/library.json')).rejects.toThrow();
      receiver.setSharing(true);
      expect(await sender.call(peer.id, 'GET', '/library.json')).toEqual({ playlists: [{ id: 'liked', songs: [] }] });
      sender.setSharing(true);
      expect(await receiver.call(senderId, 'GET', '/library.json')).toEqual({ playlists: [{ id: 'liked', songs: ['sender'] }] });
      expect(await sender.call(peer.id, 'POST', '/library', { playlists: [] })).toEqual({ received: { playlists: [] } });
      expect(calls).toEqual(['/now', '/control', '/library.json', '/library']);
    } finally {
      sender.stop(); receiver.stop();
    }
  });
});

afterAll(() => { if (storage.dir) rmSync(storage.dir, { recursive: true, force: true }); });
