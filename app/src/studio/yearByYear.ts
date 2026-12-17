import type { Track } from '@/data/music/types';
export interface YearSession {
  id: string; title: string; start: number; end: number; perYear: number; genre: string;
  winners: Record<number, Track>; candidates: Record<number, Track[]>;
  history: string[]; remoteId?: string;
}
export function nextYear(s: YearSession): number | null {
  for (let year = s.start; year <= s.end; year++) if (!s.winners[year]) return year;
  return null;
}
export function chooseYear(s: YearSession, year: number, track: Track): YearSession {
  if (year < s.start || year > s.end || s.winners[year]?.videoId === track.videoId ||
      Object.entries(s.winners).some(([y, t]) => Number(y) !== year && t.videoId === track.videoId)) return s;
  return { ...s, winners: { ...s.winners, [year]: track }, history: [...s.history, track.videoId], remoteId: undefined };
}
export function yearPlaylist(s: YearSession, current: Track[]): Track[] {
  const winners = Object.entries(s.winners).sort(([a], [b]) => Number(a) - Number(b)).map(([, t]) => t);
  const picked = new Set([...s.history, ...winners.map((t) => t.videoId)]);
  const seen = new Set<string>();
  return [...winners, ...current.filter((t) => !picked.has(t.videoId))].filter((t) => !seen.has(t.videoId) && !!seen.add(t.videoId));
}
const KEY = 'ciel:year-by-year:v1';
export function readYears(): YearSession[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '[]') as YearSession[];
    return Array.isArray(value) ? value.filter((s) => s && typeof s.id === 'string' && Number.isInteger(s.start) &&
      Number.isInteger(s.end) && s.start >= 1950 && s.end <= new Date().getFullYear() && s.start <= s.end &&
      s.winners && s.candidates && Array.isArray(s.history)) : [];
  } catch { return []; }
}
export function writeYears(sessions: YearSession[]) { localStorage.setItem(KEY, JSON.stringify(sessions)); }
