import { describe, expect, it } from 'vitest';
import type { MusicItem } from '@/data/music/types';
import { groupRadioMixes } from './radioMixGroups';

const item = (title: string, id = title): MusicItem => ({
  id, title, kind: 'playlist', subtitle: '', artists: [], album: null, thumbnail: null,
  wide: false, durationSec: null, explicit: false,
});
describe('Radio mixes', () => {
  it('separates signature stations, personal cards and ordered mood mixes', () => {
    const groups = groupRadioMixes([item('Rock Mix 2'), item('Discover Mix'), item('Rock Supermix'),
      item('My Supermix'), item('A personal mix'), item('Rock Mix 1'), item('Discover Mix')]);
    expect(groups.stations.map(x => x.title)).toEqual(['My Supermix', 'Discover Mix']);
    expect(groups.yours.map(x => x.title)).toEqual(['A personal mix']);
    expect(groups.moods[0]?.items.map(x => x.title)).toEqual(['Rock Supermix', 'Rock Mix 1', 'Rock Mix 2']);
  });
});
