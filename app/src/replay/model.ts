export const REPLAY_PERIODS = ['week', 'month', 'year', 'all'] as const;
export type ReplayPeriod = typeof REPLAY_PERIODS[number];
export const PERIOD_LABELS: Record<ReplayPeriod, string> = {
  week: 'This week', month: 'This month', year: 'This year', all: 'All time',
};

export interface ReplaySession {
  id: string;
  videoId: string;
  title: string;
  artist: string;
  artistId?: string | null;
  artistArtwork?: string | null;
  album: string | null;
  albumId: string | null;
  artwork: string | null;
  durationSec: number;
  startedAt: number;
  listenedMs: number;
  counted: boolean;
}

export interface ReplayRow {
  key: string;
  title: string;
  subtitle: string | null;
  artwork: string | null;
  ms: number;
  plays: number;
  track: ReplaySession;
}

export interface ReplaySummary {
  period: ReplayPeriod;
  totalMs: number;
  plays: number;
  songs: ReplayRow[];
  artists: ReplayRow[];
  albums: ReplayRow[];
  busiestDay: number | null;
  busiestDayMs: number;
  peakHour: number | null;
}

export function playThreshold(durationSec: number): number {
  return durationSec > 0 ? Math.max(30_000, Math.min(durationSec * 500, 240_000)) : 30_000;
}

/** Only count time during which the playhead advances normally. */
export function listenedDelta(elapsedMs: number, before: number, after: number): number {
  const advance = (after - before) * 1000;
  if (!Number.isFinite(advance) || advance <= 0 || advance > elapsedMs + 1500) return 0;
  return Math.max(0, Math.min(elapsedMs, advance, 8000));
}

export function periodStart(period: ReplayPeriod, now: number): number {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  if (period === 'all') return 0;
  if (period === 'week') date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  if (period === 'month' || period === 'year') date.setDate(1);
  if (period === 'year') date.setMonth(0);
  return date.getTime();
}

export function summarizeReplay(sessions: ReplaySession[], period: ReplayPeriod, now = Date.now()): ReplaySummary {
  const start = periodStart(period, now);
  const rows = sessions.filter((s) => s.startedAt >= start && s.startedAt <= now && s.listenedMs > 0);
  function rank(keyOf: (s: ReplaySession) => string | null, titleOf: (s: ReplaySession) => string,
    subtitleOf: (s: ReplaySession) => string | null): ReplayRow[] {
    const groups = new Map<string, ReplayRow>();
    for (const s of rows) {
      const key = keyOf(s);
      if (!key) continue;
      const row = groups.get(key);
      if (row) { row.ms += s.listenedMs; row.plays += Number(s.counted); }
      else groups.set(key, { key, title: titleOf(s), subtitle: subtitleOf(s), artwork: s.artwork,
        ms: s.listenedMs, plays: Number(s.counted), track: s });
    }
    return [...groups.values()].sort((a, b) => b.ms - a.ms || a.title.localeCompare(b.title));
  }
  const normalized = (s: string) => s.trim().toLocaleLowerCase();
  const days = new Map<number, number>();
  const hours = Array<number>(24).fill(0);
  for (const row of rows) {
    const day = new Date(row.startedAt);
    const hour = day.getHours();
    day.setHours(0, 0, 0, 0);
    days.set(day.getTime(), (days.get(day.getTime()) ?? 0) + row.listenedMs);
    hours[hour] = (hours[hour] ?? 0) + row.listenedMs;
  }
  const busiest = [...days].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  const peak = hours.indexOf(Math.max(...hours));
  return {
    period, totalMs: rows.reduce((sum, s) => sum + s.listenedMs, 0),
    plays: rows.reduce((sum, s) => sum + Number(s.counted), 0),
    songs: rank((s) => s.videoId, (s) => s.title, (s) => s.artist),
    artists: rank((s) => s.artist.trim() ? normalized(s.artist) : null, (s) => s.artist, () => null),
    albums: rank((s) => s.album ? s.albumId || `${normalized(s.album)}|${normalized(s.artist)}` : null,
      (s) => s.album!, (s) => s.artist),
    busiestDay: busiest?.[0] ?? null, busiestDayMs: busiest?.[1] ?? 0,
    peakHour: hours[peak]! > 0 ? peak : null,
  };
}

export function formatListening(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return `${minutes} min`;
  if (minutes >= 1440) return `${minutes.toLocaleString('en-US')} min`;
  return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}

export function replayPeriodLabel(period: ReplayPeriod, now = new Date()): string {
  if (period === 'month') return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(now);
  if (period === 'year') return String(now.getFullYear());
  return PERIOD_LABELS[period];
}

export function listeningSince(sessions: ReplaySession[]): string | null {
  const first = sessions.reduce((date, s) => s.listenedMs > 0 && Number.isFinite(s.startedAt)
    ? Math.min(date, s.startedAt) : date, Infinity);
  if (!Number.isFinite(first)) return null;
  const date = new Date(first);
  if (Number.isNaN(date.getTime())) return null;
  return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getFullYear() % 100).padStart(2, '0')}`;
}
