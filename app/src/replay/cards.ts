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
  const songs = summary.songs.map((row) => row.track);
  const top = songs[0] ?? null;
  const used = new Set<string>(top ? [top.videoId] : []);
  const claim = (song: ReplaySession | null) => {
    if (song) used.add(song.videoId);
    return song;
  };
  const byArtist = (name: string | undefined) => {
    const matches = songs.filter((song) => name && song.artist.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase());
    return claim(matches.find((song) => !used.has(song.videoId)) ?? matches[0] ?? null);
  };
  const artist = byArtist(summary.artists[0]?.title);
  const album = claim(songs.find((song) => song.album && song.album === summary.albums[0]?.title &&
    !used.has(song.videoId)) ?? summary.albums[0]?.track ?? null);
  const free = () => claim(songs.find((song) => !used.has(song.videoId)) ?? top);
  const clips: Record<StoryPage, ReplaySession | null> = {
    intro: top, songs: top, artists: artist, albums: album,
    minutes: free(), habits: free(), summary: top,
  };
  return clips[page];
}

/** Start just before the story reveal, following Android's fallback clip timing. */
export function storyClipStart(durationSec: number, page: StoryPage): number {
  const best = durationSec <= 0 ? 45 : durationSec < 60 ? 0 : Math.min(Math.max(20, durationSec * .3), durationSec - 30);
  const reveal = page === 'intro' ? 1.2 : page === 'artists' || page === 'songs' ? 3 : 1.6;
  return Math.max(0, best + .25 - reveal);
}
