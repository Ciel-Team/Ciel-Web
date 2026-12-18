import { create } from 'zustand';
import type { MusicItem, Track } from '@/data/music/types';

const KEY = 'app.ciel.haze:ai-music:v1';
const NAME_SIGNS = /\b(?:ai[- ]?(?:generated|cover|covers|song|songs|music|version|remix|vocals?)|made with ai|suno(?:\s?ai)?|udio)\b/i;
const NAME_SPLIT = /\s*(?:•|·|,|&|\bfeat\.?|\bft\.?)\s*/i;
export const isYouTubeId = (id: string) => /^[A-Za-z0-9_-]{11}$/.test(id);
export const nameSaysAi = (...texts: (string | null | undefined)[]) => texts.some((text) => !!text && NAME_SIGNS.test(text));

type Reports = Record<string, string[]>;
const blockedCache = new WeakMap<Reports, Set<string>>();
const reported = (reports: Reports, id: string) => Object.prototype.hasOwnProperty.call(reports, id);
function blockedArtists(reports: Reports): Set<string> {
  let keys = blockedCache.get(reports);
  if (!keys) { keys = new Set(Object.values(reports).flat()); blockedCache.set(reports, keys); }
  return keys;
}
export interface AiPreferences {
  hideAll: boolean;
  reports: Reports;
  labeled: string[];
}

function read(): AiPreferences {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<AiPreferences>;
    const reports: Reports = {};
    if (raw.reports && typeof raw.reports === 'object') {
      for (const [id, keys] of Object.entries(raw.reports)) {
        if (isYouTubeId(id) && Array.isArray(keys)) reports[id] = keys.filter((key): key is string => typeof key === 'string');
      }
    }
    return { hideAll: raw.hideAll === true, reports, labeled: Array.isArray(raw.labeled) ? raw.labeled.filter(isYouTubeId) : [] };
  } catch { return { hideAll: false, reports: {}, labeled: [] }; }
}

function save(value: AiPreferences) {
  try { localStorage.setItem(KEY, JSON.stringify(value)); } catch { /* Storage may be unavailable. */ }
}

export function artistKeys(artists: readonly { name: string; id: string | null }[]): string[] {
  return [...new Set(artists.flatMap(({ name, id }) => [
    ...(id ? [id] : []), ...(name.trim() ? ['name:' + name.trim().toLowerCase()] : []),
  ]))];
}

export function isAiHidden(item: Pick<Track, 'videoId' | 'title' | 'artists' | 'album'>, prefs: AiPreferences): boolean {
  const blocked = blockedArtists(prefs.reports);
  return reported(prefs.reports, item.videoId) || artistKeys(item.artists).some((key) => blocked.has(key)) ||
    (prefs.hideAll && (prefs.labeled.includes(item.videoId) ||
      nameSaysAi(item.title, ...item.artists.map((a) => a.name), item.album?.name)));
}

export function isAiItemHidden(item: MusicItem, prefs: AiPreferences): boolean {
  const blocked = blockedArtists(prefs.reports);
  const names = item.subtitle.split(NAME_SPLIT).map((s) => 'name:' + s.trim().toLowerCase());
  return reported(prefs.reports, item.id) || artistKeys(item.artists).some((key) => blocked.has(key)) ||
    names.some((key) => blocked.has(key)) ||
    (item.kind === 'artist' && (blocked.has(item.id) || blocked.has('name:' + item.title.trim().toLowerCase()))) ||
    (prefs.hideAll && (prefs.labeled.includes(item.id) || nameSaysAi(item.title, item.subtitle)));
}

/** Regional charts carry artist names without YouTube channel IDs. */
export function isAiChartHidden(title: string, artist: string, prefs: AiPreferences): boolean {
  return isAiHidden({ videoId: '', title, album: null,
    artists: artist.split(NAME_SPLIT).filter(Boolean).map((name) => ({ name, id: null })) }, prefs);
}

export const useAiMusic = create<AiPreferences & {
  setHideAll: (hideAll: boolean) => void;
  toggleReport: (track: Track) => void;
  markLabeled: (id: string) => void;
}>((set, get) => {
  const update = (change: Partial<AiPreferences>) => {
    const { hideAll, reports, labeled } = { ...get(), ...change };
    save({ hideAll, reports, labeled });
    set(change);
  };
  return {
    ...read(),
    setHideAll: (hideAll) => update({ hideAll }),
    toggleReport: (track) => {
      if (!isYouTubeId(track.videoId)) return;
      const reports = { ...get().reports };
      if (reported(reports, track.videoId)) delete reports[track.videoId];
      else reports[track.videoId] = artistKeys(track.artists);
      update({ reports });
    },
    markLabeled: (id) => {
      if (isYouTubeId(id) && !get().labeled.includes(id)) update({ labeled: [...get().labeled, id] });
    },
  };
});

/** YouTube's disclosure is nested inside its how-this-was-made section. */
export function youtubeLabelsAi(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(youtubeLabelsAi);
  if (!value || typeof value !== 'object') return false;
  return Object.entries(value).some(([key, child]) => key === 'howThisWasMadeSectionViewModel'
    ? JSON.stringify(child)?.includes('answer/15447836') === true : youtubeLabelsAi(child));
}
