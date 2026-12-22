import { fetchArtist, fetchPlaylist, fetchRegionalBrowse, fetchRegionalPlaylist, fetchRadio, fetchRegionalRadio } from './api';
import { collectRegions } from './regionalFeeds';
import { deviceCountry, feedRegions, useFeedCountries } from '@/state/feedCountries';
import { LIVE_MOODS, type LiveMood, type LiveMoodId } from './liveMoods';
import type { ArtistPage, ArtistRef, MusicItem, Shelf, Track } from './types';
import { usePlayer } from '@/state/player';
import { toast } from '@/state/toast';

export const moodById = (id: LiveMoodId): LiveMood => LIVE_MOODS.find((mood) => mood.id === id)!;

function timeMoods(hour: number): LiveMoodId[] {
  if (hour >= 5 && hour <= 8) return ['MORNING', 'ENERGY', 'COMMUTING', 'FITNESS', 'WELLBEING'];
  if (hour >= 9 && hour <= 11) return ['FOCUS', 'WORK', 'MOTIVATION', 'OUTDOORS', 'FEEL_GOOD'];
  if (hour >= 12 && hour <= 16) return ['FEEL_GOOD', 'EATING_COOKING', 'SPORTS', 'SUMMERTIME', 'HOLIDAY'];
  if (hour >= 17 && hour <= 19) return ['EVENING', 'COMMUTING', 'HOME', 'CHILL', 'SOCIAL', 'GAMING'];
  if (hour >= 20 && hour <= 22) return ['LOVE', 'RELAX', 'PARTY', 'WEEKEND', 'HEARTBREAK'];
  return ['SLEEP', 'AFTER_HOURS', 'ALONE_TIME', 'FEELING_BLUE', 'RELAX'];
}

export interface MoodContext {
  countries?: readonly string[];
  activity?: string | null;
}

const SOUTHERN = new Set(['AU', 'NZ', 'ZA', 'AR', 'CL', 'UY', 'PY', 'BO', 'PE', 'BR', 'NA', 'BW', 'ZW', 'ZM', 'MZ', 'MG']);
const NORTHERN = new Set(['US', 'CA', 'GB', 'IE', 'FR', 'DE', 'ES', 'IT', 'NL', 'SE', 'NO', 'FI', 'DK', 'JP', 'KR', 'CN', 'IN', 'PK', 'BD', 'MX']);

/** A broad season based on the selected feed regions, when they agree. */
export function isSummer(now: Date, countries: readonly string[]): boolean {
  const regions = countries.length ? countries : [deviceCountry()];
  const south = regions.every((c) => SOUTHERN.has(c));
  const north = regions.every((c) => NORTHERN.has(c));
  const month = now.getMonth();
  return (south && (month >= 11 || month <= 1)) || (north && month >= 5 && month <= 7);
}

const ACTIVITY_MOODS: readonly [RegExp, readonly LiveMoodId[]][] = [
  [/\b(workout|working out|fitness|gym|exercise|running|training|cardio)\b/i, ['FITNESS', 'MOTIVATION', 'ENERGY']],
  [/\b(study|studying|focus|reading|work|working|coding|office)\b/i, ['FOCUS', 'WORK', 'WELLBEING']],
  [/\b(commute|commuting|driving|drive|road trip|on the way)\b/i, ['COMMUTING', 'ENERGY', 'CHILL']],
  [/\b(cooking|dinner|breakfast|lunch|kitchen|meal)\b/i, ['EATING_COOKING', 'CHILL', 'FEEL_GOOD']],
  [/\b(gaming|games|gameplay|esports)\b/i, ['GAMING', 'ENERGY', 'FOCUS']],
  [/\b(sleep|sleeping|bedtime|fall asleep)\b/i, ['SLEEP', 'RELAX', 'ALONE_TIME']],
  [/\b(walk|walking|hiking|outdoors|outside)\b/i, ['OUTDOORS', 'WELLBEING', 'CHILL']],
  [/\b(party|friends|social|together|dance)\b/i, ['SOCIAL', 'PARTY', 'ENERGY']],
  [/\b(relax|relaxing|yoga|meditation|unwind)\b/i, ['RELAX', 'WELLBEING', 'CHILL']],
];

/** Seven hourly suggestions, using Android's time bands and the current listening context. */
export function orderedMoods(now: Date, context: MoodContext = {}): LiveMood[] {
  const suited = timeMoods(now.getHours());
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  const start = ((day + now.getHours()) % suited.length + suited.length) % suited.length;
  const activity = context.activity ?? '';
  const active = ACTIVITY_MOODS.find(([pattern]) => pattern.test(activity))?.[1] ?? [];
  const exact = LIVE_MOODS.find((mood) => mood.id === activity)?.id;
  const weekend = now.getDay() === 0 || now.getDay() === 6;
  const summer = isSummer(now, context.countries ?? []);
  const holiday = (now.getMonth() === 11 && now.getDate() >= 20) || (now.getMonth() === 0 && now.getDate() <= 3);
  const extra: LiveMoodId[] = ['CHILL', 'FEEL_GOOD', 'RELAX', 'ENERGY', 'WELLBEING', 'FOCUS', 'HOME', 'ALONE_TIME'];
  const rotate = (ids: readonly LiveMoodId[]) => {
    const at = (day + now.getHours()) % ids.length;
    return [...ids.slice(at), ...ids.slice(0, at)];
  };
  const candidates: LiveMoodId[] = [
    ...(exact ? [exact] : []), ...active,
    ...(weekend && now.getHours() >= 12 ? ['WEEKEND' as const] : []),
    ...(summer && now.getHours() >= 9 && now.getHours() <= 19 ? ['SUMMERTIME' as const] : []),
    ...(holiday ? ['HOLIDAY' as const] : []),
    ...suited.slice(start), ...suited.slice(0, start), ...rotate(extra),
  ];
  const selected: LiveMoodId[] = [];
  for (const id of candidates) {
    if (id === 'SUMMERTIME' && !summer || id === 'HOLIDAY' && !holiday || id === 'WEEKEND' && !weekend) continue;
    if (!selected.includes(id)) selected.push(id);
    if (selected.length === 7) break;
  }
  return selected.map(moodById);
}

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export function uniqueTracks(tracks: readonly Track[]): Track[] {
  const seen = new Set<string>();
  return tracks.filter((track) => !!track.videoId && !track.unavailable && !seen.has(track.videoId) && !!seen.add(track.videoId));
}

/** Regional listening terms used by Ciel's Android mood stations. */
export function moodRegionHints(countries: readonly string[]): string[] {
  return [...new Set(feedRegions(countries).flatMap((country) => {
    switch (country) {
      case 'IN': return ['bollywood', 'indian', 'hindi', 'punjabi', 'desi'];
      case 'PK': return ['pakistani', 'urdu', 'punjabi'];
      case 'KR': return ['k-pop', 'korean'];
      case 'JP': return ['j-pop', 'japanese'];
      case 'BR': return ['brazil', 'sertanejo', 'funk'];
      case 'MX': case 'ES': case 'AR': case 'CO': case 'CL': case 'PE': return ['latin', 'latino', 'reggaeton'];
      default: return [];
    }
  }))];
}

export function moodPlaylists(shelves: readonly Shelf[], mood: LiveMood, hints: readonly string[] = []): MusicItem[] {
  const candidates = shelves.map((shelf) => ({
    score: mood.words.filter((word) => shelf.title.toLowerCase().includes(word)).length,
    regional: hints.filter((word) => shelf.title.toLowerCase().includes(word)).length,
    items: shelf.items.filter((item) => item.id.startsWith('VL') || (item.kind === 'playlist' && /^(RD|PL|OLAK)/.test(item.id))),
  })).filter((shelf) => shelf.items.length);
  const best = Math.max(...candidates.map((shelf) => shelf.score));
  return candidates.filter((shelf) => shelf.score === best).sort((a, b) => b.regional - a.regional)[0]?.items ?? [];
}

export async function loadMoodQueue(mood: LiveMood, countries: readonly string[] = []): Promise<Track[]> {
  const link = { browseId: 'FEmusic_moods_and_genres_category', params: mood.params };
  const regions = feedRegions(countries);
  const queues = await collectRegions(regions.map((country) => async () => {
    const page = await fetchRegionalBrowse(link, country);
    const shelves = page.grid.length ? [...page.shelves, { title: page.title, strapline: null, layout: 'square' as const, items: page.grid, seeAll: null }] : page.shelves;
    const choices = shuffle(moodPlaylists(shelves, mood, moodRegionHints([country])).slice(0, 6)).slice(0, 3);
    const results = await Promise.allSettled(choices.map((item) => fetchRegionalPlaylist(item.id.replace(/^VL/, ''), country)));
    return results.flatMap((result) => result.status === 'fulfilled' ? result.value.tracks : []);
  }));
  return shuffle(uniqueTracks(queues.flat())).slice(0, 60);
}

let request = 0;
export async function playMood(mood: LiveMood): Promise<void> {
  const current = ++request;
  const countries = useFeedCountries.getState().countries;
  try {
    const tracks = await loadMoodQueue(mood, countries);
    if (current !== request || countries.join() !== useFeedCountries.getState().countries.join()) return;
    if (!tracks.length) throw new Error('Empty mood');
    usePlayer.getState().playTracks(tracks, 0, { title: mood.title, type: 'radio', id: mood.id });
  } catch {
    if (current === request) toast('Couldn’t load ' + mood.title);
  }
}

export type PickKind = 'release' | 'personal' | 'mood' | 'similar' | 'artist' | 'mix' | 'discovery';
export interface LivePick {
  kind: PickKind;
  title: string;
  eyebrow: string;
  subtitle: string;
  images: string[];
  id?: string;
  artist?: string;
  seed?: Track;
  mood?: LiveMood;
  tracks?: Track[];
  seeds?: Track[];
}

/** Up to three artists: the ones you play take turns with the ones you picked on the welcome, then Home's. */
export function pickArtists(history: readonly Track[], shelves: readonly Shelf[], picks: readonly ArtistRef[] = []): ArtistRef[] {
  const played = history.flatMap((track) => track.artists);
  const refs = [...Array.from({ length: Math.max(played.length, picks.length) }, (_, i) => [played[i], picks[i]]).flat()
    .filter((ref): ref is ArtistRef => !!ref),
    ...shelves.flatMap((shelf) => shelf.items.flatMap((item) => item.kind === 'artist' ? [{ name: item.title, id: item.id }] : item.artists))];
  const seen = new Set<string>();
  return refs.filter((ref) => !!ref.id?.startsWith('UC') && !seen.has(ref.id) && !!seen.add(ref.id)).slice(0, 3);
}

export async function loadPickArtists(ids: string[]): Promise<ArtistPage[]> {
  const results = await Promise.allSettled(ids.map(fetchArtist));
  return results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
}

function year(text: string): number {
  return Number(text.match(/\b(?:19|20)\d{2}\b/g)?.at(-1) ?? 0);
}

export function buildLivePicks(shelves: readonly Shelf[], history: readonly Track[], artists: readonly ArtistPage[], now: Date, context: MoodContext = {}): LivePick[] {
  const items = shelves.flatMap((shelf) => shelf.items);
  const mixes = items.filter((item) => item.kind === 'playlist' && item.id.replace(/^VL/, '').startsWith('RDTMAK'));
  const seed = history[0] ?? artists.find((artist) => artist.topSongs.length)?.topSongs[0];
  const mood = orderedMoods(now, context)[0]!;
  const picks: LivePick[] = [];
  const releases = artists.flatMap((artist) => artist.shelves.flatMap((shelf) =>
    shelf.items[0]?.kind === 'album' ? [{ item: shelf.items[0], artist: artist.name }] : []))
    .sort((a, b) => year(b.item.subtitle) - year(a.item.subtitle) ||
      Number(/\b(Single|EP)\b/i.test(b.item.subtitle)) - Number(/\b(Single|EP)\b/i.test(a.item.subtitle)));
  const release = releases[0];
  const used = new Set<string>();
  if (release) {
    picks.push({ kind: 'release', title: release.item.title, eyebrow: 'New from ' + release.artist,
      subtitle: release.item.subtitle, images: release.item.thumbnail ? [release.item.thumbnail] : [],
      id: release.item.id, artist: release.artist });
    used.add(release.artist.toLowerCase());
  }
  const personal = mixes.find((item) => /supermix/i.test(item.title));
  if (personal || seed) picks.push({ kind: 'personal', title: 'Your Station', eyebrow: 'Made for you',
    subtitle: '', images: [], id: personal?.id, seed, seeds: [...history.slice(0, 12), ...(artists[0]?.topSongs ?? []).slice(0, 5)] });
  picks.push({ kind: 'mood', title: mood.title, eyebrow: 'Mood for you', subtitle: mood.line, images: [], mood });
  let artistIndex = 0;
  for (const artist of artists) {
    if (used.has(artist.name.toLowerCase()) || !artist.topSongs.length) continue;
    used.add(artist.name.toLowerCase());
    const kind = artistIndex++ === 0 ? 'similar' : 'artist';
    const images = [artist.heroImage ?? artist.topSongs[0]?.thumbnail].filter((url): url is string => !!url);
    picks.push({ kind, title: kind === 'similar' ? artist.name + ' & Similar' : artist.name,
      eyebrow: 'Featuring ' + artist.name, subtitle: kind === 'artist' ? artist.audience ?? '' : '',
      images: [ ...images, ...artists.filter((other) => other.id !== artist.id).flatMap((other) => other.heroImage ? [other.heroImage] : []) ].slice(0, 3),
      id: artist.id, artist: artist.name, seed: artist.topSongs[0], tracks: artist.topSongs });
  }
  const mix = mixes.find((item) => /new release/i.test(item.title));
  if (mix) picks.push({ kind: 'mix', title: mix.title, eyebrow: 'Made for you', subtitle: mix.subtitle,
    images: mix.thumbnail ? [mix.thumbnail] : [], id: mix.id });
  const discover = mixes.find((item) => /discover/i.test(item.title));
  if (discover || seed) picks.push({ kind: 'discovery', title: 'Discovery Station', eyebrow: 'Made for you',
    subtitle: '', images: [], id: discover?.id, seed, seeds: [...history.slice(0, 12), ...(artists[0]?.topSongs ?? []).slice(0, 5)] });
  return picks;
}


export async function playPick(pick: LivePick): Promise<void> {
  if (pick.mood) return playMood(pick.mood);
  const current = ++request;
  const countries = useFeedCountries.getState().countries;
  const valid = () => current === request && countries.join() === useFeedCountries.getState().countries.join();
  try {
    if (pick.kind === 'artist' && pick.tracks?.length) {
      if (valid()) usePlayer.getState().playTracks(shuffle(pick.tracks), 0, { title: pick.title, type: 'artist', id: pick.id });
      return;
    }
    let mix: Track[] = [];
    if (pick.id && (pick.kind === 'personal' || pick.kind === 'discovery' || pick.kind === 'mix')) {
      if (countries.length) {
        mix = (await collectRegions(countries.map((country) => async () =>
          (await fetchRegionalPlaylist(pick.id!.replace(/^VL/, ''), country)).tracks)).catch(() => [])).flat();
      } else {
        mix = (await fetchPlaylist(pick.id.replace(/^VL/, '')).catch(() => null))?.page.tracks ?? [];
      }
    }
    if (!valid()) return;
    if (pick.kind === 'mix' && mix.length) {
      usePlayer.getState().playTracks(uniqueTracks(mix), 0, { title: pick.title, type: 'radio', id: pick.id });
      return;
    }
    const fresh = pick.kind === 'personal' || pick.kind === 'discovery';
    const seeds = fresh
      ? shuffle(uniqueTracks(pick.seeds?.length ? pick.seeds : pick.seed ? [pick.seed] : [])).slice(0, 2)
      : pick.seed ? [pick.seed] : [];
    const radios = await Promise.allSettled(seeds.map(async (seed, index) => {
      const country = countries.length ? countries[index % countries.length] : undefined;
      const radio = country ? await fetchRegionalRadio(seed.videoId, country) : await fetchRadio(seed.videoId);
      return [seed, ...radio.candidates.map((candidate) => candidate.track)];
    }));
    if (!valid()) return;
    const radioTracks = radios.flatMap((result) => result.status === 'fulfilled' ? result.value : []);
    const tracks = uniqueTracks(fresh ? shuffle([...mix, ...radioTracks.slice(0, 30)]) : [...radioTracks, ...mix]);
    if (!tracks.length) throw new Error('No playable tracks');
    usePlayer.getState().playTracks(tracks.slice(0, 60), 0, { title: pick.title, type: 'radio', id: pick.id });
  } catch {
    if (valid()) toast('Couldn’t load ' + pick.title);
  }
}
