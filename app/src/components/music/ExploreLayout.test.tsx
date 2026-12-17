import { describe, expect, it } from 'vitest';
import { editorialParts, moodColumns } from './exploreLayout';

describe('Explore layout', () => {
  it('fits mood cards to the available width with two to six columns', () => {
    expect([100, 459, 460, 699, 700, 940, 1180, 2000].map((width) => moodColumns(width)))
      .toEqual([2, 2, 2, 2, 3, 4, 5, 6]);
    expect(moodColumns(452, 12)).toBe(2);
  });

  it('separates release type and artist from the service subtitle', () => {
    expect(editorialParts('Album • Radiohead')).toEqual({ kind: 'Album', artist: 'Radiohead' });
    expect(editorialParts('Radiohead')).toEqual({ kind: '', artist: 'Radiohead' });
  });
});
