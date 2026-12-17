import { best, sharesArtist } from '@/data/match/trackMatcher';
import type { CountryChartItem } from './countryCharts';
import type { Track } from './types';

/** Match a chart entry only to a recording credited to the chart artist. */
export function matchCountryTrack(chart: Pick<CountryChartItem, 'title' | 'artist'>, tracks: Track[]): Track | null {
  const candidates = tracks.flatMap((track) => {
    const artist = track.artists.map((a) => a.name).join(', ');
    return sharesArtist(chart.artist, artist) ? [{
      track, title: track.title, artist, durationSec: track.durationSec,
      album: track.album?.name ?? null, explicit: track.explicit,
    }] : [];
  });
  return best(candidates, { title: chart.title, artist: chart.artist })?.track ?? null;
}

export async function resolveCountryTrack(chart: CountryChartItem, country: string): Promise<Track | null> {
  const { searchSongs } = await import('./api');
  return matchCountryTrack(chart, await searchSongs(chart.title + ' ' + chart.artist, country));
}

export function rotateChart<T extends { id: string }>(chart: readonly T[], first: T): T[] {
  const index = chart.findIndex((item) => item.id === first.id);
  return index < 0 ? [first, ...chart] : [...chart.slice(index), ...chart.slice(0, index)];
}

export function isCountryRadio(id: string | null | undefined): boolean {
  return Boolean(id?.startsWith('country-radio:'));
}
