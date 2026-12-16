import { describe, expect, it } from 'vitest';
import { rankRadioSeeds } from './radioSeeds';
import type { TrackEntry } from '@ciel/shared/replay';

const row = (id: string, artist: string, plays: number): TrackEntry => ({
  id, artist, title: id, plays, ms: plays * 1000, last: 1,
  album: null, albumId: null, artistId: null, art: null, days: {}, podcast: false,
});

describe('radio seeds', () => {
  it('combines months, ranks plays and limits each artist to one station', () => {
    const seeds = rankRadioSeeds([
      row('aaaaaaaaaaa', 'A', 2), row('bbbbbbbbbbb', 'A', 3),
      row('aaaaaaaaaaa', 'A', 4), row('ccccccccccc', 'B', 1),
      row('local:file', 'C', 20),
    ]);
    expect(seeds.map((t) => t.videoId)).toEqual(['aaaaaaaaaaa', 'ccccccccccc']);
  });
});
