// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCielAccount } from './cielAccount';

const user = { id: 'user1', name: 'Listener', provider: 'google', app_lock_enabled: false };
const session = { token: 'token', expiresAt: Date.now() + 60_000, user };
beforeEach(() => {
  localStorage.clear();
  useCielAccount.setState({ server: 'https://ciel.test', session, ready: true });
});
afterEach(() => { vi.unstubAllGlobals(); useCielAccount.setState({ session: null }); });

describe('Ciel account lock', () => {
  it('updates the identity flag and persists the returned user', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ user: { ...user, app_lock_enabled: true } }), { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    await useCielAccount.getState().updateAccountLock(true);
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe('https://ciel.test/api/me/identity');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual({ app_lock_enabled: true });
    expect(useCielAccount.getState().session?.user.app_lock_enabled).toBe(true);
    expect(JSON.parse(localStorage.getItem('ciel.account.session')!).user.app_lock_enabled).toBe(true);
  });

  it('refreshes the flag changed on another device and reports failed updates', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ user: { ...user, app_lock_enabled: true } }), { status: 200 }))
      .mockResolvedValueOnce(new Response('', { status: 500 }));
    vi.stubGlobal('fetch', fetcher);
    await useCielAccount.getState().refresh();
    expect(useCielAccount.getState().session?.user.app_lock_enabled).toBe(true);
    await expect(useCielAccount.getState().updateAccountLock(false)).rejects.toThrow('Could not update');
    expect(useCielAccount.getState().session?.user.app_lock_enabled).toBe(true);
  });
});
