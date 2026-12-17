import { getBridge } from '@/extension/bridge';
import { normalizeCountries } from '@/state/feedCountries';

export interface CountrySong {
  id: string;
  title: string;
  artist: string;
  artwork: string;
}

export type CountryChartKind = 'songs' | 'albums' | 'music-videos';
export interface CountryChartItem extends CountrySong {
  genres: string[];
}

const ARTWORK = /^https:\/\/is\d+-ssl\.mzstatic\.com\/image\/thumb\/[\w/.-]+\/100x(?:\d+bb|\d+mv)\.jpg$/;

export function chartUrl(country: string, kind: CountryChartKind = 'songs'): string {
  if (!normalizeCountries([country]).length || !['songs', 'albums', 'music-videos'].includes(kind)) throw new Error('Invalid chart');
  return `https://rss.marketingtools.apple.com/api/v2/${country.toLowerCase()}/music/most-played/25/${kind}.json`;
}

export function parseCountryCollection(value: unknown, country: string, kind: CountryChartKind): CountryChartItem[] {
  const feed = (value as { feed?: { country?: unknown; results?: unknown } } | null)?.feed;
  if (typeof feed?.country !== 'string' || feed.country.toUpperCase() !== country || !Array.isArray(feed.results)) {
    throw new Error('The chart did not match the selected country.');
  }
  return feed.results.flatMap((row: unknown) => {
    if (!row || typeof row !== 'object') return [];
    const r = row as Record<string, unknown>;
    if (r.kind !== undefined && r.kind !== kind) return [];
    if (typeof r.id !== 'string' || typeof r.name !== 'string' || typeof r.artistName !== 'string' ||
        typeof r.artworkUrl100 !== 'string' || !ARTWORK.test(r.artworkUrl100)) return [];
    const genres = Array.isArray(r.genres) ? r.genres.flatMap((g: unknown) => {
      const name = (g as { name?: unknown } | null)?.name;
      return typeof name === 'string' && name !== 'Music' ? [name.slice(0, 80)] : [];
    }) : [];
    const artwork = r.artworkUrl100.replace(/100x\d+bb\.jpg$/, '600x600bb.jpg')
      .replace(/100x\d+mv\.jpg$/, '600x402mv.jpg');
    return [{ id: r.id, title: r.name.slice(0, 200), artist: r.artistName.slice(0, 200), artwork, genres }];
  }).slice(0, 25);
}

/** The compact multi-country shelves use the same verified chart. */
export function parseCountryChart(value: unknown, country: string): CountrySong[] {
  return parseCountryCollection(value, country, 'songs').map(({ id, title, artist, artwork }) => ({ id, title, artist, artwork }));
}

export async function fetchCountryCollection(country: string, kind: CountryChartKind, signal?: AbortSignal): Promise<CountryChartItem[]> {
  const bridge = getBridge();
  if (!bridge) throw new Error('The Ciel extension is required to load country charts.');
  const response = await bridge.call('yt.fetch', { url: chartUrl(country, kind), method: 'GET' }, signal ? { signal } : {});
  if (response.status !== 200) throw new Error('This country chart is unavailable.');
  return parseCountryCollection(JSON.parse(response.body), country, kind);
}

export async function fetchCountryChart(country: string, signal?: AbortSignal): Promise<CountrySong[]> {
  return fetchCountryCollection(country, 'songs', signal);
}
