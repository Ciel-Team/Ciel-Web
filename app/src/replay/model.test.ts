import { describe, expect, it } from 'vitest';
import { listenedDelta, playThreshold, summarizeReplay, type ReplaySession } from './model';

const now = new Date(2026, 11, 18, 12).getTime();
const entry = (patch: Partial<ReplaySession> = {}): ReplaySession => ({
  id: 'one', videoId: 'song1', title: 'Song', artist: 'Artist', album: 'Album', albumId: 'album1',
  artwork: 'https://example.test/art', durationSec: 180, startedAt: now, listenedMs: 60_000,
  counted: false, ...patch,
});

describe('Replay statistics', () => {
  it('counts elapsed listening without treating seeks or pauses as listening', () => {
    expect(listenedDelta(1000, 2, 3)).toBe(1000);
    expect(listenedDelta(1000, 2, 80)).toBe(0);
    expect(listenedDelta(1000, 3, 3)).toBe(0);
    expect(listenedDelta(60_000, 0, 60)).toBe(8000);
    expect(playThreshold(180)).toBe(90_000);
    expect(playThreshold(1000)).toBe(240_000);
    expect(playThreshold(0)).toBe(30_000);
  });

  it('ranks songs, artists and albums by listening time and filters periods', () => {
    const summary = summarizeReplay([
      entry(), entry({ id: 'two', listenedMs: 40_000, counted: true }),
      entry({ id: 'three', videoId: 'song2', title: 'Other', artist: 'Other artist', album: null,
        albumId: null, listenedMs: 120_000, counted: true }),
      entry({ id: 'old', startedAt: new Date(2025, 11, 18).getTime(), listenedMs: 500_000 }),
    ], 'year', now);
    expect(summary.totalMs).toBe(220_000);
    expect(summary.plays).toBe(2);
    expect(summary.songs.map((s) => s.key)).toEqual(['song2', 'song1']);
    expect(summary.artists.map((s) => s.key)).toEqual(['other artist', 'artist']);
    expect(summary.albums.map((s) => s.key)).toEqual(['album1']);
    expect(summarizeReplay([], 'all', now).songs).toEqual([]);
  });

  it('uses local calendar boundaries for week and month', () => {
    const summary = summarizeReplay([
      entry({ id: 'monday', startedAt: new Date(2026, 11, 14).getTime() }),
      entry({ id: 'sunday', startedAt: new Date(2026, 11, 13, 23, 59).getTime() }),
      entry({ id: 'november', startedAt: new Date(2026, 10, 30).getTime() }),
    ], 'week', now);
    expect(summary.totalMs).toBe(60_000);
  });

  it('calculates the busiest day and listening hour for story cards', () => {
    const summary = summarizeReplay([
      entry({ startedAt: new Date(2026, 11, 15, 9).getTime(), listenedMs: 90_000 }),
      entry({ id: 'two', startedAt: new Date(2026, 11, 15, 9, 30).getTime(), listenedMs: 60_000 }),
      entry({ id: 'three', startedAt: new Date(2026, 11, 16, 12).getTime(), listenedMs: 100_000 }),
    ], 'all', now);
    expect(summary.busiestDay).toBe(new Date(2026, 11, 15).getTime());
    expect(summary.busiestDayMs).toBe(150_000);
    expect(summary.peakHour).toBe(9);
    expect(summarizeReplay([], 'all', now).peakHour).toBeNull();
  });
});
