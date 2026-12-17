import { describe, expect, it } from 'vitest';
import type { Track } from '@/data/music/types';
import { chooseYear, nextYear, yearPlaylist, type YearSession } from './yearByYear';

const song = (videoId: string): Track => ({ videoId, title: videoId, artists: [], album: null,
  durationSec: null, explicit: false, thumbnail: null, index: null, plays: null });
const initial = (): YearSession => ({ id: 'test', title: 'Years', start: 2000, end: 2002, perYear: 10,
  genre: '', winners: {}, candidates: {}, history: [] });

describe('Year by Year', () => {
  it('orders picks by year and replaces old picks without losing manual additions', () => {
    const first = chooseYear(initial(), 2002, song('c'));
    const second = chooseYear(first, 2000, song('a'));
    const third = chooseYear(second, 2000, song('z'));
    expect(nextYear(third)).toBe(2001);
    expect(yearPlaylist(third, [song('a'), song('extra'), song('extra')]).map((t) => t.videoId)).toEqual(['z', 'c', 'extra']);
    expect(third.history).toEqual(['c', 'a', 'z']);
  });
  it('rejects duplicate and out-of-range picks and completes after every year', () => {
    const first = chooseYear(initial(), 2000, song('a'));
    expect(chooseYear(first, 1999, song('b'))).toBe(first);
    expect(chooseYear(first, 2001, song('a'))).toBe(first);
    expect(chooseYear(first, 2000, song('a'))).toBe(first);
    const done = chooseYear(chooseYear(first, 2001, song('b')), 2002, song('c'));
    expect(nextYear(done)).toBeNull();
  });
});
