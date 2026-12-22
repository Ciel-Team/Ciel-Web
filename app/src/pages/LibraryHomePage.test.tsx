import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import LibraryHomePage from './LibraryHomePage';

vi.mock('@/data/music/queries', () => ({
  useSignedIn: () => false,
  useLibrary: () => ({ data: undefined }),
}));
vi.mock('@/extension/useSpotifyAuth', () => ({ useSpotifySignedIn: () => false }));
vi.mock('@/extension/useYtAuth', () => ({ useYtAuth: () => ({ state: 'missing' }) }));
vi.mock('@/state/localMusic', () => ({
  useLocalMusic: (select: (s: object) => unknown) => select({ entries: [], load: async () => {} }),
}));
vi.mock('@/playback/downloadedStore', () => ({
  useDownloads: (select: (s: object) => unknown) => select({ meta: {} }),
}));
vi.mock('@/playback/download', () => ({ syncDownloadsWithDisk: async () => {} }));
vi.mock('@/components/music/play', () => ({ playList: vi.fn() }));
vi.mock('@/components/music/Lockups', () => ({ CircleLockup: () => null, SquareLockup: () => null }));
vi.mock('@/components/PrefetchLink', () => ({
  PrefetchLink: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock('@/replay/ReplayCards', () => ({ ReplayCards: () => <div data-testid="replay-cards" /> }));
vi.mock('@/replay/store', () => ({
  useReplay: (select: (s: object) => unknown) => select({ sessions: [{
    id: 'one', videoId: 'song', title: 'Song', artist: 'Artist', album: null, albumId: null,
    artwork: null, durationSec: 180, startedAt: Date.now() - 1000, listenedMs: 60_000, counted: true,
  }] }),
}));

it('keeps Replay cards separate from library navigation', () => {
  const html = renderToStaticMarkup(<MemoryRouter><LibraryHomePage /></MemoryRouter>);
  expect(html).toContain('data-testid="replay-cards"');
  expect(html).toContain('href="/library/playlists"');
  expect(html).toContain('href="/downloads"');
  expect(html).not.toContain('href="/replay"');
  expect(html).not.toContain('href="/settings/listen-together"');
  expect(html).not.toContain('href="/library/made-for-you"');
});
