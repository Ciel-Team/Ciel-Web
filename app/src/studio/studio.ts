import type { Track } from '@/data/music/types';

export interface StudioBrief {
  title: string;
  count: number;
  terms: string[];
  seeds: string[];
  avoid: string[];
  maxPerArtist: number;
  clean: boolean;
}

export interface StudioTrack {
  track: Track;
  locked: boolean;
}

export interface StudioDraft {
  version: 1;
  prompt: string;
  brief: StudioBrief | null;
  tracks: StudioTrack[];
  excluded: string[];
  lessArtists: string[];
}

const genres = [
  'hip hop', 'hip-hop', 'r&b', 'soul', 'jazz', 'house', 'techno', 'ambient', 'lo-fi', 'lofi',
  'rock', 'indie', 'pop', 'metal', 'classical', 'folk', 'country', 'reggae', 'funk', 'disco',
  'electronic', 'dance', 'acoustic', 'synthwave', 'salsa', 'afrobeats', 'latin', 'punk', 'trance',
];
const moods = ['chill', 'mellow', 'relaxing', 'calm', 'upbeat', 'energetic', 'sad', 'happy', 'dreamy',
  'romantic', 'focus', 'workout', 'sleep', 'party', 'rainy', 'dark', 'summer', 'nostalgic', 'instrumental'];

const normalize = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const unique = (values: string[]) => [...new Map(values.map((v) => [normalize(v), v.trim()])).values()].filter(Boolean);
const splitList = (s: string) => s.split(/,|\s+and\s+|\s*&\s*/i).map((v) => v.trim()).filter(Boolean);

export function emptyDraft(): StudioDraft {
  return { version: 1, prompt: '', brief: null, tracks: [], excluded: [], lessArtists: [] };
}

/** Interpret common requests locally so the listener can review every search term. */
export function parseBrief(prompt: string): StudioBrief {
  const text = prompt.trim();
  const avoidClauses = [...text.matchAll(/\b(?:avoid|without|exclude|skip|no)\s+([^.;!?\n]+)/gi)].map((m) => m[1]!.split(/,\s*(?:then|start|keep|include|make)\b/i)[0]!);
  let wanted = text;
  for (const clause of avoidClauses) wanted = wanted.replace(clause, ' ');
  const seeds = [...text.matchAll(/\b(?:similar to|in the style of|inspired by|like|vibes of)\s+([^.;!?\n]+)/gi)]
    .flatMap((m) => splitList(m[1]!.split(/,\s*(?:start|keep|make|avoid|with|then)\b/i)[0]!))
    .filter((s) => /^[\p{Lu}\d]/u.test(s) && s.length <= 45);
  const terms = unique([...moods, ...genres].filter((word) =>
    new RegExp('(?:^|\\W)' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:$|\\W)', 'i').test(wanted)));
  const count = Number(text.match(/\b(\d{1,3})\s+(?:(?:[a-z-]+)\s+){0,3}(?:songs?|tracks?|tunes)\b/i)?.[1] ?? 30);
  const named = text.match(/\b(?:called|titled|named)\s+["“']?([^"”'.\n]{2,60})/i)?.[1]?.trim();
  const title = named || (terms.slice(0, 3).join(' ') || seeds[0] || 'New mix').replace(/^./, (c) => c.toUpperCase());
  return {
    title: title.slice(0, 80), count: Math.max(5, Math.min(200, count)),
    terms: terms.length ? terms : seeds.length ? [] : [text.slice(0, 80)].filter(Boolean),
    seeds: unique(seeds.filter((s) => !terms.some((t) => normalize(t) === normalize(s)))),
    avoid: unique(avoidClauses.flatMap(splitList)),
    maxPerArtist: /\b(?:no repeats?|one (?:song|track) per artist|diverse artists)\b/i.test(text) ? 1 : 3,
    clean: /\b(?:clean|no explicit|family.friendl|kid.friendl)\w*/i.test(text),
  };
}

export function searchQueries(brief: StudioBrief): string[] {
  const terms = brief.terms.map((t) => t.trim()).filter(Boolean);
  const genre = terms.filter((t) => genres.includes(t.toLowerCase()));
  const mood = terms.filter((t) => !genre.includes(t));
  return unique([
    [...mood.slice(0, 2), ...genre.slice(0, 2)].join(' '),
    ...genre.slice(0, 3).map((g) => [...mood.slice(0, 1), g].join(' ')),
    ...brief.seeds.map((s) => s.trim()).filter(Boolean).slice(0, 4),
    ...(!genre.length ? mood.slice(0, 3) : []),
  ]).slice(0, 6);
}

function recordingKey(t: Track) {
  return normalize(t.title) + '|' + normalize(t.artists[0]?.name ?? '');
}

/** Interleave search results, respecting locks, exclusions and artist limits. */
export function selectTracks(
  brief: StudioBrief, batches: Track[][], keep: StudioTrack[], excluded: string[], lessArtists: string[],
): StudioTrack[] {
  const result = [...keep].slice(0, brief.count);
  const ids = new Set([...excluded, ...result.map((r) => r.track.videoId)]);
  const recordings = new Set(result.map((r) => recordingKey(r.track)));
  const artists = new Map<string, number>();
  const artistOf = (t: Track) => normalize(t.artists[0]?.name ?? '');
  for (const r of result) artists.set(artistOf(r.track), (artists.get(artistOf(r.track)) ?? 0) + 1);
  const avoid = [...brief.avoid, ...lessArtists].map(normalize).filter(Boolean);
  const max = Math.max(1, Math.min(10, brief.maxPerArtist));
  for (let i = 0; i < Math.max(0, ...batches.map((b) => b.length)) && result.length < brief.count; i++) {
    for (const batch of batches) {
      const t = batch[i];
      if (!t || !t.videoId || ids.has(t.videoId) || recordings.has(recordingKey(t)) || (brief.clean && t.explicit)) continue;
      const artist = artistOf(t);
      const text = normalize([t.title, ...t.artists.map((a) => a.name)].join(' '));
      if (avoid.some((a) => (' ' + text + ' ').includes(' ' + a + ' ')) || (artist && (artists.get(artist) ?? 0) >= max)) continue;
      ids.add(t.videoId);
      recordings.add(recordingKey(t));
      artists.set(artist, (artists.get(artist) ?? 0) + 1);
      result.push({ track: t, locked: false });
      if (result.length >= brief.count) break;
    }
  }
  return result;
}
