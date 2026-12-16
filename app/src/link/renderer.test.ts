// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { useGuestLibrary } from '@/data/music/guestLibrary';
import { exportLibrary, localLists, mergeLibrary, readSong, wireSong } from './renderer';

const song = { videoId: 'abcdefghijk', title: 'Song', artist: 'Artist', artistId: 'UCartist', durationText: '3:42' };

beforeEach(() => {
  localStorage.clear();
  useGuestLibrary.setState({ tracks: [], items: [] });
});

describe('Android Link library format', () => {
  it('reads Android stored and remote songs and writes both formats', () => {
    const track = readSong(song)!;
    expect(track.durationSec).toBe(222);
    expect(track.artists).toEqual([{ name: 'Artist', id: 'UCartist' }]);
    expect(wireSong(track)).toMatchObject({ videoId: song.videoId, id: song.videoId, duration: 222, durationText: '3:42' });
    expect(readSong({ id: song.videoId, artists: [{ name: 'Artist' }], duration: 222 })?.durationSec).toBe(222);
    expect(readSong({ videoId: 'https://example.com' })).toBeNull();
  });

  it('merges likes, playlists and saved cards additively and idempotently', async () => {
    const library = {
      playlists: [{ id: 'liked', title: 'Liked songs', songs: [song] },
        { id: 'p1', title: 'Road', songs: [song] }],
      saved: [{ browseId: 'MPREb_album', title: 'Album' }],
      followed: [{ browseId: 'UCartist', title: 'Artist' }],
    };
    mergeLibrary(library); mergeLibrary(library);
    expect(useGuestLibrary.getState().tracks).toHaveLength(1);
    expect(useGuestLibrary.getState().items.map((i) => i.kind).sort()).toEqual(['album', 'artist', 'playlist']);
    expect(localLists()).toHaveLength(1);
    expect(localLists()[0]?.songs).toHaveLength(1);
    const exported = await exportLibrary();
    expect(exported.playlists.map((p) => p.id)).toEqual(['liked', 'p1']);
    expect(exported.saved.map((p) => p.browseId)).toEqual(['MPREb_album']);
    expect(exported.followed.map((p) => p.browseId)).toEqual(['UCartist']);
  });
});
