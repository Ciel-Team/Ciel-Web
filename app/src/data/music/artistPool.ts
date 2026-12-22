import { create } from 'zustand';
import { isExactArtistMatch } from '@/lib/artistCredits';
import { fetchArtist, fetchSearch } from './api';
import { fetchCountryChart } from './countryCharts';
import type { MusicItem } from './types';

/** The charts can be slow or out of reach: these keep the grid full either way (the phone's list). */
const STARS = [
  'Taylor Swift', 'The Weeknd', 'Drake', 'Bad Bunny', 'Billie Eilish', 'Ariana Grande', 'Ed Sheeran', 'Dua Lipa',
  'SZA', 'Kendrick Lamar', 'Bruno Mars', 'Lady Gaga', 'Post Malone', 'Travis Scott', 'Rihanna', 'Beyoncé',
  'Coldplay', 'Imagine Dragons', 'BTS', 'BLACKPINK', 'Olivia Rodrigo', 'Sabrina Carpenter', 'Doja Cat',
  'Harry Styles', 'Eminem', 'Arctic Monkeys', 'Linkin Park', 'Shakira', 'Karol G', 'Peso Pluma', 'Arijit Singh',
  'Justin Bieber', 'Miley Cyrus', 'Chappell Roan', 'Tyler, The Creator', 'Frank Ocean', 'Lana Del Rey', 'Metallica',
];
const LOOKUPS_AT_ONCE = 12;
const CHART_WAIT_MS = 6000;

/** The first credited name of a chart entry ("A & B", "A feat. C", "A, B"). */
export function leadArtist(credit: string): string {
  return credit.split(/\s*(?:,|&|\bfeat\.?|\bft\.?|\bx\b|\bwith\b)\s*/i)[0]?.trim() ?? '';
}

/** Names in order, each once, compared without case. */
export function uniqueNames(names: readonly string[]): string[] {
  const seen = new Set<string>();
  return names.filter((name) => {
    const key = name.trim().toLowerCase();
    return !!key && !seen.has(key) && !!seen.add(key);
  });
}

/** The YouTube Music artist answering to exactly this name, with their picture. */
export async function findArtist(name: string): Promise<MusicItem | null> {
  const results = await fetchSearch(name);
  return [...results.top, ...results.artists].find((item) => item.kind === 'artist' && isExactArtistMatch(item.title, name)) ?? null;
}

/** Artists similar to this one: the "Fans might also like" row of their page. */
export async function similarArtists(id: string, count: number): Promise<MusicItem[]> {
  const page = await fetchArtist(id);
  const seen = new Set([id]);
  return page.shelves.flatMap((shelf) => shelf.items)
    .filter((item) => item.kind === 'artist' && item.id.startsWith('UC') && !seen.has(item.id) && !!seen.add(item.id))
    .slice(0, count);
}

/**
 * The welcome's artists, looked up from the moment the welcome shows so the grid is full when it opens. Each
 * shows as soon as it is found; more are looked up as the user picks.
 */
export const useArtistPool = create<{ artists: MusicItem[]; finished: boolean }>(() => ({ artists: [], finished: false }));

let wanted = 0;
let filling = false;
let wake: (() => void) | null = null;

export function wantArtists(count: number, country: string) {
  wanted = Math.max(wanted, count);
  wake?.();
  if (filling) return;
  filling = true;
  void fill(country).finally(() => useArtistPool.setState({ finished: true }));
}

async function fill(country: string) {
  const chart = await fetchCountryChart(country, AbortSignal.timeout(CHART_WAIT_MS)).catch(() => []);
  const names = uniqueNames([...chart.map((song) => leadArtist(song.artist)), ...STARS]);
  for (let i = 0; i < names.length; i += LOOKUPS_AT_ONCE) {
    while (useArtistPool.getState().artists.length >= wanted) await new Promise<void>((resolve) => { wake = resolve; });
    await Promise.all(names.slice(i, i + LOOKUPS_AT_ONCE).map(async (name) => {
      const found = await findArtist(name).catch(() => null);
      if (found) useArtistPool.setState((s) => (s.artists.some((a) => a.id === found.id) ? s : { artists: [...s.artists, found] }));
    }));
  }
}
