import { create } from 'zustand';
import type { MusicItem, Track } from '@/data/music/types';

const KEY = 'ciel:ai-music:v1';
const signs = /\b(ai[- ]?(generated|cover|covers|song|songs|music|version|remix|vocals?)|made with ai|suno(\s?ai)?|udio)\b/i;
const youtubeId = /^[A-Za-z0-9_-]{11}$/;
interface Preferences { hideAll: boolean; reported: string[]; labeled: string[] }
const empty: Preferences = { hideAll: false, reported: [], labeled: [] };
function read(): Preferences {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Preferences>;
    const ids = (value: unknown) => Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string' && youtubeId.test(id)) : [];
    return { hideAll: p.hideAll === true, reported: ids(p.reported), labeled: ids(p.labeled) };
  } catch { return empty; }
}
function persist(p: Preferences) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* Session settings remain usable. */ }
}
interface Store extends Preferences {
  setHideAll(value: boolean): void;
  toggleReport(id: string): void;
  label(id: string): void;
}
export const useAiMusic = create<Store>((set, get) => {
  const save = (patch: Partial<Preferences>) => {
    set(patch);
    const { hideAll, reported, labeled } = get();
    persist({ hideAll, reported, labeled });
  };
  return { ...read(), setHideAll: (hideAll) => save({ hideAll }),
    toggleReport: (id) => {
      if (!youtubeId.test(id)) return;
      const { reported } = get();
      save({ reported: reported.includes(id) ? reported.filter((v) => v !== id) : [...reported, id] });
    },
    label: (id) => { if (youtubeId.test(id) && !get().labeled.includes(id)) save({ labeled: [...get().labeled, id] }); },
  };
});
export function hidesAi(id: string | null, texts: (string | null | undefined)[], p: Preferences): boolean {
  if (id && p.reported.includes(id)) return true;
  return p.hideAll && (!!id && p.labeled.includes(id) || texts.some((text) => !!text && signs.test(text)));
}
export function hidesTrack(track: Track, p: Preferences = useAiMusic.getState()): boolean {
  return hidesAi(track.videoId, [track.title, ...track.artists.map((a) => a.name), track.album?.name], p);
}
export function hidesItem(item: MusicItem, p: Preferences): boolean {
  return hidesAi(item.kind === 'song' || item.kind === 'video' ? item.id : null, [item.title, item.subtitle], p);
}
/** YouTube links to this disclosure regardless of the interface language. */
export function youtubeSaysAi(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(youtubeSaysAi);
  return Object.entries(value).some(([key, child]) => key === 'howThisWasMadeSectionViewModel'
    ? JSON.stringify(child).includes('answer/15447836') : youtubeSaysAi(child));
}
const checks = new Map<string, Promise<boolean>>();
export function checkYoutubeAi(id: string): Promise<boolean> {
  if (!youtubeId.test(id)) return Promise.resolve(false);
  if (useAiMusic.getState().labeled.includes(id)) return Promise.resolve(true);
  const existing = checks.get(id);
  if (existing) return existing;
  const check = (async () => {
    const { getInnertube } = await import('@/playback/youtube/innertube');
    const yt = await getInnertube();
    const response = await yt.actions.execute('/next', { videoId: id, client: 'WEB', parse: false });
    if (!response.success) throw new Error('YouTube disclosure unavailable');
    const labeled = youtubeSaysAi(response.data);
    if (labeled) useAiMusic.getState().label(id);
    return labeled;
  })().catch(() => { checks.delete(id); return false; });
  checks.set(id, check);
  return check;
}
