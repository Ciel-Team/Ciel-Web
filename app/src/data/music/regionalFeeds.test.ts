import { describe, expect, it } from 'vitest';
import { collectRegions, mergeRegionalPages, mergeRegionalShelves } from './regionalFeeds';
import type { Shelf } from './types';

function shelf(title: string, ...ids: string[]): Shelf {
  return {
    title, layout: 'square', strapline: null, seeAll: null,
    items: ids.map((id) => ({
      id, kind: 'song', title: id, subtitle: '', artists: [], album: null,
      thumbnail: null, wide: false, durationSec: null, explicit: false,
    })),
  };
}

describe('regional feeds', () => {
  it('interleaves regions and merges duplicate shelves and items', () => {
    const merged = mergeRegionalShelves([
      [shelf('Mix', 'a', 'b'), shelf('First', 'c')],
      [shelf('mix', 'b', 'd'), shelf('Second', 'e')],
    ]);
    expect(merged.map((s) => s.title)).toEqual(['Mix', 'First', 'Second']);
    expect(merged[0]!.items.map((i) => i.id)).toEqual(['a', 'b', 'd']);
  });

  it('keeps successful regions and continues each remaining page', async () => {
    const values = await collectRegions([async () => 1, async () => { throw Error('offline'); }, async () => 3]);
    expect(values).toEqual([1, 3]);
    await expect(collectRegions([async () => { throw Error('offline'); }])).rejects.toThrow('offline');
    const pages = mergeRegionalPages([
      { data: [shelf('A', 'a')], next: async () => ({ data: [shelf('B', 'b')], next: null }) },
      { data: [shelf('C', 'c')], next: null },
    ]);
    expect((await pages.next!()).data.map((s) => s.title)).toEqual(['B']);
  });
});
