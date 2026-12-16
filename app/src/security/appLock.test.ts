// @vitest-environment happy-dom
import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppLock, validPin, verifyPin, watchAppLock } from './appLock';

const CONFIG = 'ciel:app-lock:v1';
beforeEach(() => {
  vi.stubGlobal('crypto', webcrypto);
  localStorage.clear();
  useAppLock.getState().reload();
});
afterEach(() => vi.unstubAllGlobals());

describe('local app lock', () => {
  it('requires a numeric PIN and stores only a salted verifier', async () => {
    expect(validPin('12345')).toBe(false);
    expect(validPin('123456')).toBe(true);
    await expect(useAppLock.getState().enable('abc123')).rejects.toThrow('6 to 12 digits');
    await useAppLock.getState().enable('123456');
    const saved = localStorage.getItem(CONFIG)!;
    expect(saved).not.toContain('123456');
    expect(JSON.parse(saved)).toMatchObject({ version: 1, salt: expect.stringMatching(/^[a-f0-9]{32}$/), hash: expect.stringMatching(/^[a-f0-9]{64}$/) });
    useAppLock.getState().reload();
    expect(useAppLock.getState().locked).toBe(true);
    await expect(useAppLock.getState().unlock('654321')).rejects.toThrow('Incorrect PIN');
    await useAppLock.getState().unlock('123456');
    expect(useAppLock.getState().locked).toBe(false);
    useAppLock.getState().lock();
    expect(useAppLock.getState().locked).toBe(true);
  });

  it('requires the existing PIN to change or disable the lock', async () => {
    const store = useAppLock.getState();
    await store.enable('123456');
    await expect(store.disable('111111')).rejects.toThrow('Incorrect PIN');
    await store.change('123456', '987654');
    await expect(verifyPin('123456')).rejects.toThrow('Incorrect PIN');
    await store.disable('987654');
    expect(localStorage.getItem(CONFIG)).toBeNull();
    expect(useAppLock.getState().enabled).toBe(false);
  });

  it('persists retry delays and fails closed on a damaged record', async () => {
    await useAppLock.getState().enable('123456');
    for (let i = 0; i < 5; i++) await expect(verifyPin('000000')).rejects.toThrow('Incorrect PIN');
    await expect(verifyPin('123456')).rejects.toThrow('Try again in');
    localStorage.setItem(CONFIG, '{broken');
    useAppLock.getState().reload();
    expect(useAppLock.getState().locked).toBe(true);
    await expect(verifyPin('123456')).rejects.toThrow('unavailable');
  });

  it('locks when the page is backgrounded and removes listeners on cleanup', async () => {
    const store = useAppLock.getState();
    await store.enable('123456');
    const stop = watchAppLock();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(useAppLock.getState().locked).toBe(true);
    visibility.mockReturnValue('visible');
    await store.unlock('123456');
    stop();
    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(useAppLock.getState().locked).toBe(false);
    visibility.mockRestore();
  });
});
