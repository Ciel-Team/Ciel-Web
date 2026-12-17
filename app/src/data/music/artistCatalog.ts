import type { BrowseLink, MusicItem, Track } from './types';
import { fetchAlbum, fetchArtist, fetchPlaylist } from './api';
import { mapBrowse } from './mappers';
import { getMusicClient } from '@/playback/youtube/innertube';

export function isArtistRelease(item: Pick<MusicItem, 'id'>): boolean {
  return /^(MPREb|OLAK5uy_|VLOLAK5uy_)/.test(item.id);
}

/** Follow all pages and reject stalled continuations before starting downloads. */
export async function collectPages<T>(
  first: T[], token: string | null, next: (token: string) => Promise<{ items: T[]; token: string | null }>,
): Promise<T[]> {
  const items = [...first];
  const seen = new Set<string>();
  while (token) {
    if (seen.has(token)) throw new Error('Repeated catalog continuation.');
    seen.add(token);
    const page = await next(token);
    if (!page.items.length) throw new Error('Empty catalog continuation.');
    items.push(...page.items);
    token = page.token;
  }
  return items;
}

async function releaseGrid(link: BrowseLink): Promise<MusicItem[]> {
  const yt = await getMusicClient();
  const { YTNodes } = await import('youtubei.js/web');
  const first = await yt.actions.execute('/browse', {
    browseId: link.browseId, ...(link.params && { params: link.params }), client: 'YTMUSIC', parse: true,
  });
  const memo = first.contents_memo;
  const grids = memo?.getType(YTNodes.Grid) ?? [];
  const lists = [...(memo?.getType(YTNodes.MusicShelf) ?? []), ...(memo?.getType(YTNodes.MusicPlaylistShelf) ?? [])];
  const page = mapBrowse({ sections: [...grids, ...lists] }, '');
  const token = grids[0]?.continuation ?? (lists.length === 1 ? lists[0]?.continuation : null) ?? null;
  if (!page.grid.length) throw new Error('Could not load the artist’s releases.');
  return collectPages(page.grid, token, async (continuation) => {
    const result = await yt.actions.execute('/browse', { continuation, client: 'YTMUSIC', parse: true });
    const contents = result.continuation_contents as unknown as {
      type?: string; items?: unknown[]; contents?: unknown[]; continuation?: string | null;
    } | undefined;
    if (!contents || !['GridContinuation', 'MusicShelfContinuation', 'MusicPlaylistShelfContinuation'].includes(contents.type ?? '')) {
      throw new Error('Could not load the next release page.');
    }
    const section = contents.type === 'GridContinuation'
      ? { type: 'Grid', items: contents.items ?? [] }
      : { type: 'MusicShelf', contents: contents.contents ?? [] };
    return { items: mapBrowse({ sections: [section] }, '').grid, token: contents.continuation ?? null };
  });
}

/** Load the complete discography, limiting concurrent album requests to four. */
export async function artistCatalog(id: string): Promise<Track[]> {
  const artist = await fetchArtist(id);
  const releases: MusicItem[] = [];
  for (const shelf of artist.shelves) {
    if (!shelf.items.some(isArtistRelease)) continue;
    const items = shelf.seeAll ? await releaseGrid(shelf.seeAll) : shelf.items;
    releases.push(...items.filter(isArtistRelease));
  }
  const unique = [...new Map(releases.map((release) => [release.id, release])).values()];
  if (!unique.length) throw new Error('No releases found for this artist.');
  const results: Track[][] = new Array(unique.length);
  let index = 0;
  await Promise.all(Array.from({ length: Math.min(4, unique.length) }, async () => {
    while (index < unique.length) {
      const i = index++;
      const release = unique[i]!;
      if (release.id.startsWith('MPREb')) {
        results[i] = (await fetchAlbum(release.id)).tracks;
      } else {
        const playlistId = release.id.startsWith('VLOLAK') ? release.id : 'VL' + release.id;
        const { page, more } = await fetchPlaylist(playlistId);
        const tracks = [...page.tracks];
        let next = more;
        while (next) {
          const chunk = await next();
          if (!chunk.data.length) break;
          tracks.push(...chunk.data);
          next = chunk.next;
        }
        results[i] = tracks;
      }
      if (!results[i]?.length) throw new Error(`Could not load ${release.title}.`);
    }
  }));
  const seen = new Set<string>();
  return results.flat().filter((track) => {
    if (seen.has(track.videoId)) return false;
    seen.add(track.videoId);
    return true;
  });
}

export function needsCatalogConfirmation(count: number): boolean { return count > 200; }

