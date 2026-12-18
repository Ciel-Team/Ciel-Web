import { formatListening, replayPeriodLabel, type ReplaySession, type ReplaySummary } from './model';

export const STORY_PAGES = ['intro', 'minutes', 'artists', 'songs', 'albums', 'habits', 'summary'] as const;
export type StoryPage = typeof STORY_PAGES[number];

export interface ReplayCard {
  label: string;
  value: string;
  detail: string;
  page: StoryPage;
  artwork: string | null;
}

const plays = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'play' : 'plays'}`;

export function replayCards(summary: ReplaySummary): ReplayCard[] {
  if (!summary.totalMs) return [];
  const song = summary.songs[0], artist = summary.artists[0], album = summary.albums[0];
  const cards: ReplayCard[] = [{
    label: 'Minutes of music', value: Math.floor(summary.totalMs / 60_000).toLocaleString('en-US'),
    detail: `${plays(summary.plays)} · ${replayPeriodLabel(summary.period)}`,
    page: 'minutes', artwork: song?.artwork ?? null,
  }];
  if (song) cards.push({ label: 'Top song', value: song.title, detail: `${song.subtitle ?? ''} · ${plays(song.plays)}`,
    page: 'songs', artwork: song.artwork });
  if (artist) cards.push({ label: 'Top artist', value: artist.title,
    detail: `${formatListening(artist.ms)} · ${plays(artist.plays)}`, page: 'artists', artwork: artist.artwork });
  if (album) cards.push({ label: 'Top album', value: album.title,
    detail: `${album.subtitle ?? ''} · ${formatListening(album.ms)}`, page: 'albums', artwork: album.artwork });
  return cards;
}

export function storyPages(summary: ReplaySummary): StoryPage[] {
  return STORY_PAGES.filter((page) => page !== 'albums' || summary.albums.length > 0);
}

export function storyTrack(summary: ReplaySummary, page: StoryPage): ReplaySession | null {
  if (page === 'artists') return summary.artists[0]?.track ?? null;
  if (page === 'albums') return summary.albums[0]?.track ?? null;
  return summary.songs[0]?.track ?? null;
}
