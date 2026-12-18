import { fetchAlbum, fetchBrowsePages, fetchPlaylist, type Paged } from './api';
import type { ArtistPage, BrowsePage, MusicItem, Track } from './types';

export const needsCatalogConfirmation = (count: number) => count > 200;
export const isCatalogRelease = (item: Pick<MusicItem, 'id'>) =>
  /^(?:MPREb|(?:VL)?OLAK5uy_)/.test(item.id);

/** Keep the first occurrence of each release and song, in catalogue order. */
export function distinctCatalog(releases: { id: string; songs: Track[] }[]): Track[] {
  const releaseIds = new Set<string>(), songIds = new Set<string>();
  return releases.flatMap((release) => {
    if (releaseIds.has(release.id)) return [];
    releaseIds.add(release.id);
    return release.songs.filter((song) => {
      if (!song.videoId || song.unavailable || songIds.has(song.videoId)) return false;
      songIds.add(song.videoId); return true;
    });
  });
}

async function allBrowsePages(first: Paged<BrowsePage>, signal: AbortSignal): Promise<BrowsePage[]> {
  const pages = [first.data];
  const seen = new Set<NonNullable<typeof first.next>>();
  let next = first.next;
  while (next) {
    signal.throwIfAborted();
    if (seen.has(next)) throw new Error('Repeated artist catalogue page');
    seen.add(next);
    const page = await next();
    pages.push(page.data); next = page.next;
  }
  return pages;
}

/** Load the artist's albums and singles, including See All and playlist continuations. */
export async function fetchArtistCatalog(artist: ArtistPage, signal: AbortSignal): Promise<Track[]> {
  const releases = new Map<string, MusicItem>();
  for (const shelf of artist.shelves) {
    signal.throwIfAborted();
    if (!shelf.items.some(isCatalogRelease)) continue;
    const pages = shelf.seeAll ? await allBrowsePages(await fetchBrowsePages(shelf.seeAll), signal) : [];
    const items = [...shelf.items, ...pages.flatMap((p) => [...p.grid, ...p.shelves.flatMap((s) => s.items)])];
    for (const item of items) if (isCatalogRelease(item) && !releases.has(item.id)) releases.set(item.id, item);
  }
  if (!releases.size) throw new Error('No releases found for this artist');
  const items = [...releases.values()];
  const results: { id: string; songs: Track[] }[] = new Array(items.length);
  let index = 0;
  const worker = async () => {
    while (index < items.length) {
      signal.throwIfAborted();
      const i = index++, item = items[i]!;
      let songs: Track[];
      if (item.id.startsWith('MPREb')) songs = (await fetchAlbum(item.id)).tracks;
      else {
        const playlist = await fetchPlaylist(item.id.startsWith('VL') ? item.id : `VL${item.id}`);
        songs = [...playlist.page.tracks];
        let next = playlist.more;
        const seen = new Set<NonNullable<typeof next>>();
        while (next) {
          signal.throwIfAborted();
          if (seen.has(next)) throw new Error('Repeated release page');
          seen.add(next);
          const page = await next(); songs.push(...page.data); next = page.next;
        }
      }
      if (!songs.length) throw new Error(`Couldn’t load ${item.title}`);
      results[i] = { id: item.id, songs };
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, worker));
  signal.throwIfAborted();
  return distinctCatalog(results);
}
