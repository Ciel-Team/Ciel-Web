// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCielAccount } from '@/account/cielAccount';
import { useAppLock } from './appLock';
import { AppLockGate } from './AppLockGate';

afterEach(() => { vi.unstubAllGlobals(); useCielAccount.setState({ session: null }); });

describe('account-required app lock', () => {
  it('requires a local PIN before opening the app for a locked account', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    localStorage.clear();
    useAppLock.getState().reload();
    useCielAccount.setState({ ready: true, hydrate: async () => {}, session: {
      token: 'token', expiresAt: Date.now() + 60_000,
      user: { id: 'u', name: 'Listener', provider: 'google', app_lock_enabled: true },
    } });
    const rootNode = document.createElement('div');
    document.body.append(rootNode);
    const root = createRoot(rootNode);
    const router = createMemoryRouter([{ element: <AppLockGate />, children: [{ path: '/', element: <p>Private area</p> }] }]);
    try {
      await act(async () => root.render(<RouterProvider router={router} />));
      expect(rootNode.textContent).toContain('Set up app lock');
      expect(rootNode.textContent).not.toContain('Private area');
      await act(async () => useAppLock.getState().enable('123456'));
      expect(rootNode.textContent).toContain('Private area');
      await act(async () => useAppLock.getState().lock());
      expect(rootNode.textContent).toContain('Ciel is locked');
      expect(rootNode.querySelector('[inert]')).not.toBeNull();
    } finally {
      await act(async () => root.unmount());
      rootNode.remove(); router.dispose();
      localStorage.clear(); useAppLock.getState().reload();
    }
  });
});
