import type { Track } from '@/data/music/types';
import type { NeteaseSong } from './types';
import { neteaseKey } from '@/addons/resolve';

export function neteaseTracks(songs: NeteaseSong[]): Track[] {
  return songs.map((song) => ({
    videoId: neteaseKey(song.id), title: song.title,
    artists: song.artists.map((name) => ({ name, id: null })),
    album: song.album ? { name: song.album, id: null } : null,
    durationSec: song.durationSec, explicit: false, thumbnail: song.artwork, index: null, plays: 'NetEase',
  }));
}
