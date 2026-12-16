import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const storage = vi.hoisted(() => ({ dir: '' }));
vi.mock('electron', () => ({
  app: { getPath: () => storage.dir },
  safeStorage: {
    isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'secret_service',
    encryptString: (s: string) => Buffer.from(s), decryptString: (b: Buffer) => b.toString(),
  },
}));
import { NeteaseAccount, rotateCookies } from './neteaseAccount';

beforeEach(() => { storage.dir = mkdtempSync(join(tmpdir(), 'ciel-netease-test-')); });
afterEach(() => { vi.unstubAllGlobals(); rmSync(storage.dir, { recursive: true, force: true }); });

describe('NetEase account', () => {
  it('keeps only supported cookies and removes expired values', () => {
    expect(rotateCookies({ MUSIC_U: 'old', __csrf: 'a' }, [
      'MUSIC_U=new; HttpOnly', '__csrf=; Max-Age=0', 'other=value; Path=/',
    ])).toEqual({ MUSIC_U: 'new' });
  });
  it('completes QR sign-in without exposing cookies to the renderer', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ code: 200, unikey: 'key12345678' }))
      .mockResolvedValueOnce(Response.json({ code: 801 }))
      .mockResolvedValueOnce(Response.json({ code: 803 }, { headers: { 'set-cookie': 'MUSIC_U=secret; Path=/' } }))
      .mockResolvedValueOnce(Response.json({ code: 200, profile: { userId: 123, nickname: 'Listener', vipType: 1 } }));
    vi.stubGlobal('fetch', fetchMock);
    const account = new NeteaseAccount();
    expect(await account.start()).toContain('https://music.163.com/login?codekey=');
    expect(await account.poll()).toBe('waiting');
    expect(await account.poll()).toBe('signed-in');
    expect(account.status()).toEqual({ signedIn: true, available: true, profile: { nickname: 'Listener', vip: true } });
    expect(new NeteaseAccount().status().signedIn).toBe(true);
    expect(JSON.stringify(account.status())).not.toContain('secret');
    await account.signOut();
    expect(new NeteaseAccount().status().signedIn).toBe(false);
  });
  it('links an existing cloud upload without transferring file bytes again', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ code: 200, unikey: 'key12345678' }))
      .mockResolvedValueOnce(Response.json({ code: 803 }, { headers: { 'set-cookie': 'MUSIC_U=secret; Path=/' } }))
      .mockResolvedValueOnce(Response.json({ code: 200, profile: { userId: 123, nickname: 'Listener' } }))
      .mockResolvedValueOnce(Response.json({ code: 200, needUpload: false, songId: 123 }))
      .mockResolvedValueOnce(Response.json({ code: 200, result: { resourceId: 'resource' } }))
      .mockResolvedValueOnce(Response.json({ code: 200, songId: 123 }))
      .mockResolvedValueOnce(Response.json({ code: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const account = new NeteaseAccount();
    await account.start(); await account.poll();
    const file = join(storage.dir, 'Song.flac');
    writeFileSync(file, 'audio');
    await account.upload(file);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      'https://music.163.com/weapi/login/qrcode/unikey',
      'https://music.163.com/weapi/login/qrcode/client/login',
      'https://music.163.com/weapi/w/nuser/account/get',
      'https://music.163.com/weapi/cloud/upload/check',
      'https://music.163.com/weapi/nos/token/alloc',
      'https://music.163.com/weapi/upload/cloud/info/v2',
      'https://music.163.com/weapi/cloud/pub/v2',
    ]);
    await expect(account.upload(join(storage.dir, 'missing.exe'))).rejects.toThrow();
  });
});
