// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { recentStations, type RadioStation } from './radioHistory';

const mix = (id: string): RadioStation => ({ type: 'mix', id, title: id, artist: 'Mix', artwork: null, playlistId: id });

describe('radio history', () => {
  it('moves replayed stations to the front without duplicates', () => {
    expect(recentStations([mix('a'), mix('b')], mix('b')).map((s) => s.id)).toEqual(['b', 'a']);
  });
  it('keeps the most recent twelve stations', () => {
    const list = Array.from({ length: 12 }, (_, i) => mix(String(i)));
    const result = recentStations(list, mix('new'));
    expect(result).toHaveLength(12);
    expect(result[0]?.id).toBe('new');
    expect(result.at(-1)?.id).toBe('10');
  });
});
