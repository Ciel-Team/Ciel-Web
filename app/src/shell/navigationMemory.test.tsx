// @vitest-environment happy-dom
import { act, createElement, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, NavigationType, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/data/music/queries', () => ({
  useLibraryPlaylists: () => ({ data: [] }),
  useSignedIn: () => false,
  prefetchPageData: () => {},
}));

vi.mock('@/data/spotify/queries', () => ({
  useSpotifyPlaylists: () => ({ data: [] }),
}));

vi.mock('@/extension/useExtensionUpdate', () => ({
  useExtensionUpdate: () => ({ state: 'current' }),
}));

vi.mock('@/extension/useSpotifyAuth', () => ({
  useSpotifySignedIn: () => false,
}));

vi.mock('@/extension/useYtAuth', () => ({
  useYtAuth: () => ({ state: 'ready', auth: { browserSignedIn: false, connected: false } }),
  useSelectChannel: () => ({ mutate: () => {} }),
  useSetConnected: () => ({ mutate: () => {} }),
  useRefreshYtAuth: () => ({ mutate: () => {} }),
}));

import { Sidebar } from './Sidebar';
import {
  getLastNonSettingsHref,
  getLastSearchHref,
  getSavedRouteScroll,
  recordLocation,
  resetNavigationMemory,
  resolveScrollTopForNavigation,
  saveRouteScroll,
  useRouteMemoryAndScroll,
} from './navigationMemory';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Harness() {
  const scrollRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  useRouteMemoryAndScroll(scrollRef, contentRef);

  return createElement(
    'div',
    null,
    createElement(Sidebar),
    createElement(
      'main',
      { ref: scrollRef, id: 'scrollable-page' },
      createElement(
        'div',
        { ref: contentRef, 'data-testid': 'location' },
        `${location.pathname}${location.search}`,
      ),
      createElement(
        Routes,
        null,
        createElement(Route, { path: '/home', element: createElement('div', null, 'Home') }),
        createElement(Route, { path: '/search', element: createElement('div', null, 'Search') }),
        createElement(Route, { path: '/settings/*', element: createElement('div', null, 'Settings') }),
        createElement(Route, { path: '/settings', element: createElement('div', null, 'Settings') }),
      ),
    ),
  );
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  resetNavigationMemory();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function clickLink(selector: string) {
  const el = document.querySelector<HTMLElement>(selector);
  expect(el).not.toBeNull();
  act(() => {
    el!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  });
}

function toggleSettings(close = false) {
  clickLink('button[aria-label="Account menu"]');
  const item = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    .find((el) => el.textContent?.trim() === (close ? 'Close Settings' : 'Settings'));
  expect(item).toBeDefined();
  act(() => item!.click());
}

function getLocationText(): string {
  return host.querySelector('[data-testid="location"]')?.textContent ?? '';
}

function scrollPageTo(top: number) {
  const main = host.querySelector<HTMLElement>('#scrollable-page')!;
  main.scrollTop = top;
  act(() => {
    main.dispatchEvent(new Event('scroll'));
  });
}

describe('navigationMemory', () => {
  it('tracks last non-settings route and last search URL with query params', () => {
    recordLocation({ pathname: '/search', search: '?q=khalid' });
    expect(getLastSearchHref()).toBe('/search?q=khalid');
    expect(getLastNonSettingsHref()).toBe('/search?q=khalid');

    recordLocation({ pathname: '/settings' });
    recordLocation({ pathname: '/settings/playback' });
    expect(getLastNonSettingsHref()).toBe('/search?q=khalid');
    expect(getLastSearchHref()).toBe('/search?q=khalid');
  });

  it('restores scroll on POP or explicit restore state, and resets on fresh navigations', () => {
    saveRouteScroll('/home', 1200);
    expect(
      resolveScrollTopForNavigation({ key: '/home', navigationType: NavigationType.Push, restoreState: null }),
    ).toBe(0);
    expect(
      resolveScrollTopForNavigation({
        key: '/home',
        navigationType: NavigationType.Push,
        restoreState: { restoreScroll: true },
      }),
    ).toBe(1200);
    expect(
      resolveScrollTopForNavigation({ key: '/home', navigationType: NavigationType.Pop, restoreState: null }),
    ).toBe(1200);
  });

  it('returns to the previous search page and scroll position when clicking Search or Settings again', () => {
    act(() => {
      root.render(
        createElement(MemoryRouter, { initialEntries: ['/search?q=khalid'] }, createElement(Harness)),
      );
    });
    expect(getLocationText()).toBe('/search?q=khalid');

    // Happy-dom lets scrollTop be assigned; simulate user scrolling down on Search.
    scrollPageTo(640);
    expect(getSavedRouteScroll('/search?q=khalid')).toBe(640);

    // Open Settings from the account menu.
    toggleSettings();
    expect(getLocationText()).toBe('/settings');
    expect(host.querySelector<HTMLElement>('#scrollable-page')!.scrollTop).toBe(0);

    // Clicking Search in sidebar returns to the previous search results and scroll offset.
    clickLink('a[href="/search?q=khalid"]');
    expect(getLocationText()).toBe('/search?q=khalid');
    expect(host.querySelector<HTMLElement>('#scrollable-page')!.scrollTop).toBe(640);

    // Close Settings from the account menu.
    toggleSettings();
    expect(getLocationText()).toBe('/settings');
    toggleSettings(true);
    expect(getLocationText()).toBe('/search?q=khalid');
    expect(host.querySelector<HTMLElement>('#scrollable-page')!.scrollTop).toBe(640);
  });

  it('preserves Home scroll position across entering and exiting Settings', () => {
    act(() => {
      root.render(createElement(MemoryRouter, { initialEntries: ['/home'] }, createElement(Harness)));
    });
    expect(getLocationText()).toBe('/home');

    scrollPageTo(1180);
    expect(getSavedRouteScroll('/home')).toBe(1180);

    toggleSettings();
    expect(getLocationText()).toBe('/settings');

    // Exit Settings via Home link -> restores Home at y = 1180.
    clickLink('a[href="/home"]:not([aria-label="Ciel, Home"])');
    expect(getLocationText()).toBe('/home');
    expect(host.querySelector<HTMLElement>('#scrollable-page')!.scrollTop).toBe(1180);

    // Clicking Settings then clicking Settings again also returns to Home at y = 1180.
    toggleSettings();
    expect(getLocationText()).toBe('/settings');
    toggleSettings(true);
    expect(getLocationText()).toBe('/home');
    expect(host.querySelector<HTMLElement>('#scrollable-page')!.scrollTop).toBe(1180);
  });
});
