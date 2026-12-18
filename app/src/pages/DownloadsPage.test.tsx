// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Track } from '@/data/music/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mockPlayTracks = vi.fn();
const mockPlayNext = vi.fn();
const mockShuffleToggle = vi.fn();
const mockReveal = vi.fn().mockResolvedValue(true);
const mockRemove = vi.fn().mockResolvedValue(true);
const mockList = vi.fn().mockResolvedValue([]);
let mockSignedIn = true;

vi.mock('@/desktop', () => ({
  desktop: {
    platform: 'win32',
    downloads: {
      save: vi.fn(),
      saveLyrics: vi.fn(),
      saveAnimatedArt: vi.fn(),
      exists: vi.fn().mockResolvedValue(true),
      list: (...args: unknown[]) => mockList(...args),
      remove: (...args: unknown[]) => mockRemove(...args),
      reveal: (...args: unknown[]) => mockReveal(...args),
    },
  },
}));

vi.mock('@/data/music/queries', () => ({
  useSignedIn: () => mockSignedIn,
  useLibraryPlaylists: () => ({ data: [] }),
  useLikeStatus: () => ({ data: undefined, isPending: false }),
  useSetLiked: () => ({ mutate: vi.fn(), isPending: false }),
  useSetDisliked: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveFromPlaylist: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveFromHistory: () => ({ mutate: vi.fn(), isPending: false }),
  usePlaylistOptions: () => ({ data: [], isPending: false, isError: false }),
  useAddToPlaylist: () => ({ mutate: vi.fn() }),
  albumQuery: vi.fn(),
  playlistQuery: vi.fn(),
}));

vi.mock('@/extension/useSpotifyAuth', () => ({
  useSpotifySignedIn: () => false,
  openSpotifySignIn: vi.fn(),
  useRefreshSpotifyAuth: () => vi.fn(),
  useSetSpotifyConnected: () => ({ mutate: vi.fn() }),
  useSpotifyAuth: () => ({ state: 'signed-out' }),
}));

vi.mock('@/data/spotify/queries', () => ({
  useSpotifyPlaylists: () => ({ data: [] }),
}));

vi.mock('@/extension/useExtensionUpdate', () => ({
  useExtensionUpdate: () => ({ state: 'none' }),
}));

let mockNowPlaying: { videoId: string; title: string; artist: string } | null = null;
let mockPlayerStatus: 'idle' | 'playing' = 'idle';

vi.mock('@/state/player', () => ({
  usePlayer: Object.assign(
    (selector: (s: unknown) => unknown) =>
      selector({
        nowPlaying: mockNowPlaying,
        queue: mockNowPlaying ? [{ track: sampleTracks[0], source: { title: 'Downloads', type: 'other' } }] : [],
        index: 0,
        status: mockPlayerStatus,
        shuffle: false,
        toggleShuffle: mockShuffleToggle,
        togglePlay: vi.fn(),
        playTracks: mockPlayTracks,
        playNext: mockPlayNext,
      }),
    {
      getState: () => ({
        nowPlaying: mockNowPlaying,
        shuffle: false,
        toggleShuffle: mockShuffleToggle,
        playTracks: mockPlayTracks,
        playNext: mockPlayNext,
        addToQueue: vi.fn(),
        startRadio: vi.fn(),
      }),
    },
  ),
  upgradeQuality: vi.fn(),
  revertToOriginal: vi.fn(),
  convertVersion: vi.fn(),
}));

import { Sidebar } from '@/shell/Sidebar';
import { useUi } from '@/state/ui';
import DownloadsPage from './DownloadsPage';
import { setDownloadSettings, useDownloads } from '@/playback/download';

let host: HTMLDivElement;
let root: Root;
let queryClient: QueryClient;

const sampleTracks: Track[] = [
  {
    videoId: 'vid-1',
    title: 'After Hours',
    artists: [{ id: 'UC_W', name: 'The Weeknd' }],
    album: { id: 'MPREb_1', name: 'After Hours' },
    durationSec: 361,
    explicit: false,
    thumbnail: 'https://example.com/1.jpg',
    index: 1,
    plays: null,
  },
  {
    videoId: 'vid-2',
    title: 'Midnight City',
    artists: [{ id: 'UC_M', name: 'M83' }],
    album: { id: 'MPREb_2', name: 'Hurry Up' },
    durationSec: 243,
    explicit: false,
    thumbnail: 'https://example.com/2.jpg',
    index: 2,
    plays: null,
  },
];

beforeEach(() => {
  localStorage.clear();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mockSignedIn = true;
  mockNowPlaying = null;
  mockPlayerStatus = 'idle';
  mockPlayTracks.mockClear();
  mockPlayNext.mockClear();
  mockReveal.mockClear();
  mockRemove.mockClear();
  mockList.mockResolvedValue([]);
  setDownloadSettings({ quality: 'auto', downloadLyrics: true, downloadAnimatedArt: false });
  useDownloads.setState({ active: {}, activeMeta: {}, downloaded: {}, meta: {}, failed: {}, collections: {} });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe('Library navigation', () => {
  it('keeps a single Library entry in the sidebar when signed in or out', () => {
    const renderSidebar = () => act(() => {
      root.render(<QueryClientProvider client={queryClient}><MemoryRouter><Sidebar /></MemoryRouter></QueryClientProvider>);
    });
    const check = () => {
      const links = Array.from(host.querySelectorAll('a'));
      expect(links.some((a) => a.getAttribute('href') === '/library')).toBe(true);
      for (const path of ['/downloads', '/local-music', '/library/playlists', '/library/albums', '/library/artists']) {
        expect(links.some((a) => a.getAttribute('href') === path)).toBe(false);
      }
    };
    renderSidebar();
    check();
    mockSignedIn = false;
    renderSidebar();
    check();
  });
});

describe('Sidebar collapse', () => {
  it('toggles the compact state and saves the preference', () => {
    useUi.getState().setSidebarCollapsed(false);
    act(() => {
      root.render(<QueryClientProvider client={queryClient}><MemoryRouter><Sidebar /></MemoryRouter></QueryClientProvider>);
    });
    const collapse = host.querySelector<HTMLButtonElement>('button[aria-label="Collapse sidebar"]')!;
    expect(collapse).toBeTruthy();
    const navigation = host.querySelector<HTMLAnchorElement>('a[aria-label="Library"]')!;
    expect(collapse.classList.contains('ciel-nav-item')).toBe(true);
    for (const className of ['h-10', 'px-2.5', 'rounded-[11px]', 'hover:bg-quinary']) {
      expect(collapse.classList.contains(className)).toBe(navigation.classList.contains(className));
    }
    act(() => collapse.click());
    expect(host.querySelector('nav[aria-label="Main"]')?.getAttribute('data-collapsed')).toBe('true');
    expect(localStorage.getItem('ciel:sidebar-collapsed')).toBe('1');
    act(() => host.querySelector<HTMLButtonElement>('button[aria-label="Expand sidebar"]')!.click());
    expect(localStorage.getItem('ciel:sidebar-collapsed')).toBe('0');
  });
});
