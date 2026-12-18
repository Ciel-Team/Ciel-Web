import type { AiPreferences } from '@/state/aiMusic';
import { isAiHidden, isAiItemHidden } from '@/state/aiMusic';
import type { BrowsePage, SearchResults, Shelf, Track } from './types';

export const visibleTracks = (tracks: Track[], prefs: AiPreferences) => tracks.filter((track) => !isAiHidden(track, prefs));

export function visibleShelves(shelves: Shelf[], prefs: AiPreferences): Shelf[] {
  return shelves.flatMap((shelf) => {
    const items = shelf.items.filter((item) => !isAiItemHidden(item, prefs));
    return items.length ? [{ ...shelf, items }] : [];
  });
}

export function visibleSearch(results: SearchResults, prefs: AiPreferences): SearchResults {
  const visible = (items: SearchResults['top']) => items.filter((item) => !isAiItemHidden(item, prefs));
  return { top: visible(results.top), songs: visible(results.songs), artists: visible(results.artists),
    albums: visible(results.albums), playlists: visible(results.playlists), videos: visible(results.videos) };
}

export function visibleBrowse(page: BrowsePage, prefs: AiPreferences): BrowsePage {
  return { ...page, shelves: visibleShelves(page.shelves, prefs),
    grid: page.grid.filter((item) => !isAiItemHidden(item, prefs)), tracks: visibleTracks(page.tracks, prefs) };
}
