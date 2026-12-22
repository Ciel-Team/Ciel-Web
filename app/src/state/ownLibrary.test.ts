import { describe, expect, it } from 'vitest';
import type { MusicItem, Track } from '@/data/music/types';
import { ownSection } from './ownLibrary';

const item = (kind: MusicItem['kind'], id: string) =>
  ({ kind, id, title: id, subtitle: '', artists: [], album: null, thumbnail: null, wide: false, durationSec: null, explicit: false }) as MusicItem;

describe('Library on this computer', () => {
  const kept = {
    liked: [{ videoId: 'v1' } as Track],
    saved: [item('album', 'MPREb_1'), item('playlist', 'VL1')],
    followed: [item('artist', 'UC1')],
    picks: [],
  };
  it('fills the sections a signed-out library can hold', () => {
    expect(ownSection(kept, 'albums')?.grid.map((i) => i.id)).toEqual(['MPREb_1']);
    expect(ownSection(kept, 'playlists')?.grid.map((i) => i.id)).toEqual(['VL1']);
    expect(ownSection(kept, 'artists')?.grid.map((i) => i.id)).toEqual(['UC1']);
    expect(ownSection(kept, 'songs')?.tracks.map((t) => t.videoId)).toEqual(['v1']);
  });
  it('leaves account-only sections to the account', () => {
    expect(ownSection(kept, 'recent')).toBeNull();
    expect(ownSection(kept, 'made-for-you')).toBeNull();
  });
});
