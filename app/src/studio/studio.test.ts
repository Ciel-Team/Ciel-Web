import { describe, expect, it } from 'vitest';
import type { Track } from '@/data/music/types';
import { parseBrief, searchQueries, selectTracks } from './studio';

const track = (id: string, artist: string, title = id, explicit = false): Track => ({
  videoId: id, title, artists: [{ name: artist, id: null }], album: null,
  durationSec: null, explicit, thumbnail: null, index: null, plays: null,
});

describe('playlist studio', () => {
  it('reads a reviewable brief and keeps exclusions out of searches', () => {
    const brief = parseBrief('20 chill jazz tracks like Miles Davis. Avoid pop.');
    expect(brief.count).toBe(20);
    expect(brief.terms).toEqual(['chill', 'jazz']);
    expect(brief.seeds).toEqual(['Miles Davis']);
    expect(brief.avoid).toEqual(['pop']);
    expect(searchQueries(brief)).toContain('Miles Davis');
    expect(searchQueries(brief)).not.toContain('pop');
  });

  it('preserves locked tracks and filters duplicates, exclusions and explicit songs', () => {
    const brief = { ...parseBrief('jazz'), count: 5, maxPerArtist: 1, clean: true, avoid: ['Bad'] };
    const kept = { track: track('1', 'Miles', 'Blue'), locked: true };
    const result = selectTracks(brief, [[
      track('2', 'Miles', 'Blue'), track('3', 'Miles', 'Other'), track('4', 'Bad'),
      track('5', 'Coltrane', 'A', true), track('6', 'Monk'), track('7', 'Bill'),
    ]], [kept], ['7'], []);
    expect(result.map((r) => r.track.videoId)).toEqual(['1', '6']);
    expect(result[0]?.locked).toBe(true);
  });

  it('interleaves sources before taking more from one source', () => {
    const brief = { ...parseBrief('jazz'), count: 5 };
    const result = selectTracks(brief, [[track('a', 'A'), track('b', 'B')], [track('c', 'C')]], [], [], []);
    expect(result.map((r) => r.track.videoId)).toEqual(['a', 'c', 'b']);
  });
});
