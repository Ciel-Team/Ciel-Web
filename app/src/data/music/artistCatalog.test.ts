import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArtistPage, MusicItem, Track } from './types';

const api = vi.hoisted(() => ({ fetchAlbum: vi.fn(), fetchBrowsePages: vi.fn(), fetchPlaylist: vi.fn() }));
vi.mock('./api', () => api);
import { distinctCatalog, fetchArtistCatalog, needsCatalogConfirmation } from './artistCatalog';

const song = (videoId: string) => ({ videoId, title: videoId, artists: [], album: null,
  durationSec: null, explicit: false, thumbnail: null, index: null, plays: null }) satisfies Track;
const release = (id: string) => ({ id, kind: 'album', title: id, subtitle: '', artists: [], album: null,
  thumbnail: null, wide: false, durationSec: null, explicit: false }) satisfies MusicItem;
const album = release('MPREb_1'), single = release('OLAK5uy_2');
const artist: ArtistPage = { id: 'UC1', name: 'Artist', heroImage: null, audience: null, description: null,
  topSongs: [], topSongsSeeAll: null, shelves: [{ title: 'Albums', strapline: null, layout: 'square',
    items: [album], seeAll: { browseId: 'all', params: null } }] };

beforeEach(() => vi.resetAllMocks());
describe('artist catalogue', () => {
  it('loads release and playlist continuations and deduplicates songs', async () => {
    api.fetchBrowsePages.mockResolvedValue({ data: { grid: [album], shelves: [] },
      next: async () => ({ data: { grid: [single], shelves: [] }, next: null }) });
    api.fetchAlbum.mockResolvedValue({ tracks: [song('a'), song('b')] });
    api.fetchPlaylist.mockResolvedValue({ page: { tracks: [song('b')] },
      more: async () => ({ data: [song('c')], next: null }) });
    expect((await fetchArtistCatalog(artist, new AbortController().signal)).map((t) => t.videoId)).toEqual(['a', 'b', 'c']);
    expect(api.fetchPlaylist).toHaveBeenCalledWith('VLOLAK5uy_2');
  });
  it('honors cancellation and confirms large downloads', async () => {
    const abort = new AbortController(); abort.abort();
    await expect(fetchArtistCatalog(artist, abort.signal)).rejects.toThrow();
    expect(needsCatalogConfirmation(200)).toBe(false);
    expect(needsCatalogConfirmation(201)).toBe(true);
    expect(distinctCatalog([{ id: 'a', songs: [song('x')] }, { id: 'a', songs: [song('y')] }])).toEqual([song('x')]);
  });
});
