import { beforeEach, describe, expect, it, vi } from 'vitest';
import { artistCatalog, collectPages, isArtistRelease, needsCatalogConfirmation } from './artistCatalog';
import { fetchAlbum, fetchArtist, fetchPlaylist } from './api';

vi.mock('./api', () => ({ fetchAlbum: vi.fn(), fetchArtist: vi.fn(), fetchPlaylist: vi.fn() }));
vi.mock('@/playback/youtube/innertube', () => ({ getMusicClient: vi.fn() }));
const track = (videoId: string) => ({ videoId, title: videoId });
const release = (id: string) => ({ id, title: id });
beforeEach(() => vi.resetAllMocks());

describe('artist catalog', () => {
  it('follows pages and rejects cycles or empty continuations', async () => {
    expect(await collectPages([1], 'a', async (token) => token === 'a'
      ? { items: [2], token: 'b' } : { items: [3], token: null })).toEqual([1, 2, 3]);
    await expect(collectPages([1], 'a', async () => ({ items: [2], token: 'a' }))).rejects.toThrow('Repeated');
    await expect(collectPages([1], 'a', async () => ({ items: [], token: null }))).rejects.toThrow('Empty');
  });
  it('deduplicates releases and tracks across albums and paginated playlists', async () => {
    vi.mocked(fetchArtist).mockResolvedValue({ shelves: [
      { items: [release('MPREb1'), release('OLAK5uy_2'), release('MPREb1'), release('UCartist')], seeAll: null },
    ] } as never);
    vi.mocked(fetchAlbum).mockResolvedValue({ tracks: [track('a'), track('b')] } as never);
    vi.mocked(fetchPlaylist).mockResolvedValue({
      page: { tracks: [track('b')] }, more: async () => ({ data: [track('c')], next: null }),
    } as never);
    expect((await artistCatalog('UCartist')).map((t) => t.videoId)).toEqual(['a', 'b', 'c']);
    expect(fetchAlbum).toHaveBeenCalledTimes(1);
    expect(fetchPlaylist).toHaveBeenCalledWith('VLOLAK5uy_2');
  });
  it('rejects incomplete releases and confirms large catalogs', async () => {
    vi.mocked(fetchArtist).mockResolvedValue({ shelves: [{ items: [release('MPREb1')], seeAll: null }] } as never);
    vi.mocked(fetchAlbum).mockResolvedValue({ tracks: [] } as never);
    await expect(artistCatalog('UCartist')).rejects.toThrow('Could not load');
    expect(isArtistRelease(release('UCartist'))).toBe(false);
    expect(needsCatalogConfirmation(200)).toBe(false);
    expect(needsCatalogConfirmation(201)).toBe(true);
  });
});
