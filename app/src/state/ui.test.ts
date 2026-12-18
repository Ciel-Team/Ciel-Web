// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('starts with default preferences when storage is blocked', async () => {
  const blocked = { getItem: () => { throw new DOMException('Blocked', 'SecurityError'); } };
  vi.stubGlobal('localStorage', blocked);
  vi.stubGlobal('sessionStorage', blocked);
  const { useUi } = await import('./ui');
  expect(useUi.getState()).toMatchObject({ theme: 'system', sidebarCollapsed: false, installBannerDismissed: false,
    fullScreenTheme: 'simple', fullScreenPanel: null });
});

it('applies appearance changes when storage writes fail', async () => {
  const blocked = { getItem: () => null, setItem: () => { throw new DOMException('Full', 'QuotaExceededError'); },
    removeItem: () => { throw new DOMException('Blocked', 'SecurityError'); } };
  vi.stubGlobal('localStorage', blocked);
  vi.stubGlobal('sessionStorage', blocked);
  const { useUi } = await import('./ui');
  useUi.getState().setTheme('light');
  useUi.getState().setSidebarCollapsed(true);
  useUi.getState().setFullScreenTheme('glassy');
  useUi.getState().setFullScreenPanel('lyrics');
  useUi.getState().setFullScreenPanel(null);
  useUi.getState().dismissInstallBanner();
  expect(useUi.getState()).toMatchObject({ theme: 'light', sidebarCollapsed: true, fullScreenTheme: 'glassy',
    fullScreenPanel: null, installBannerDismissed: true });
  expect(document.documentElement.dataset.theme).toBe('light');
});

it('follows OS changes in System mode and updates the favicon', async () => {
  const media = new EventTarget() as EventTarget & { matches: boolean };
  media.matches = false;
  vi.spyOn(window, 'matchMedia').mockReturnValue(media as MediaQueryList);
  const link = document.createElement('link');
  link.rel = 'icon';
  document.head.append(link);
  try {
    const { useUi } = await import('./ui');
    expect(useUi.getState().theme).toBe('system');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(link.getAttribute('href')).toContain('black-transparent.svg');
    media.matches = true;
    media.dispatchEvent(new Event('change'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(link.getAttribute('href')).toContain('white-transparent.svg');
    useUi.getState().setTheme('light');
    media.dispatchEvent(new Event('change'));
    expect(document.documentElement.dataset.theme).toBe('light');
  } finally { link.remove(); vi.restoreAllMocks(); }
});
