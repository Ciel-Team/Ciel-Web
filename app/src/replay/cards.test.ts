import { describe, expect, it } from 'vitest';
import { replayCards, storyClipStart, storyPages, storyTrack } from './cards';
import { summarizeReplay, type ReplaySession } from './model';

const now = Date.now();
const track: ReplaySession = {
  id: 'one', videoId: 'video', title: 'Song', artist: 'Artist', album: 'Album', albumId: 'album',
  artwork: 'https://example.test/art', durationSec: 180, startedAt: now, listenedMs: 120_000, counted: true,
};

describe('Replay cards and stories', () => {
  it('builds cards from real listening data and selects the matching audio', () => {
    const summary = summarizeReplay([track], 'all', now);
    expect(replayCards(summary).map((c) => [c.label, c.page])).toEqual([
      ['Minutes of music', 'minutes'], ['Top song', 'songs'], ['Top artist', 'artists'], ['Top album', 'albums'],
    ]);
    expect(storyTrack(summary, 'artists')?.videoId).toBe('video');
    expect(storyTrack(summary, 'albums')?.artwork).toBe(track.artwork);
    expect(storyPages(summary)).toContain('albums');
  });

  it('omits unavailable album cards and avoids empty highlights', () => {
    const summary = summarizeReplay([{ ...track, album: null, albumId: null }], 'all', now);
    expect(replayCards(summary)).toHaveLength(3);
    expect(storyPages(summary)).not.toContain('albums');
    const empty = summarizeReplay([], 'all', now);
    expect(replayCards(empty)).toEqual([]);
    expect(storyTrack(empty, 'songs')).toBeNull();
  });

  it('uses distinct clips where possible and aligns their starts with story reveals', () => {
    const summary = summarizeReplay([
      track,
      { ...track, id: 'two', videoId: 'two', artist: 'Other', album: 'Other album', albumId: 'other', listenedMs: 90_000 },
      { ...track, id: 'three', videoId: 'three', artist: 'Third', album: 'Third album', albumId: 'third', listenedMs: 60_000 },
    ], 'all', now);
    expect(storyTrack(summary, 'songs')?.videoId).toBe('video');
    expect(storyTrack(summary, 'minutes')?.videoId).toBe('two');
    expect(storyTrack(summary, 'habits')?.videoId).toBe('three');
    expect(storyClipStart(180, 'songs')).toBeCloseTo(51.25);
    expect(storyClipStart(45, 'songs')).toBe(0);
    expect(storyClipStart(0, 'intro')).toBeCloseTo(44.05);
  });
});
