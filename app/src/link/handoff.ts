import { best, sharesArtist, withinSeconds } from '@/data/match/trackMatcher';
import { searchSongs } from '@/data/music/api';
import { usePlayer } from '@/state/player';
import { readSong } from './renderer';
import type { Track } from '@/data/music/types';

/** Resolve a phone's recording on this device, including songs with provider-specific IDs. */
export async function resolveRemoteSong(raw: unknown): Promise<Track | null> {
  const direct = readSong(raw);
  if (direct) return direct;
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as { title?: unknown; artist?: unknown; artists?: { name?: unknown }[]; duration?: unknown };
  const title = typeof row.title === 'string' ? row.title.trim().slice(0, 200) : '';
  const artist = Array.isArray(row.artists) ? row.artists.map((a) => typeof a?.name === 'string' ? a.name : '').filter(Boolean).join(', ')
    : typeof row.artist === 'string' ? row.artist : '';
  if (!title || !artist) return null;
  const durationSec = typeof row.duration === 'number' && row.duration > 0 ? row.duration : null;
  const target = { title, artist, durationSec };
  const candidates = (await searchSongs(title + ' ' + artist)).map((track) => ({
    title: track.title, artist: track.artists.map((a) => a.name).join(', '),
    durationSec: track.durationSec, album: track.album?.name ?? null, track,
  })).filter((c) => sharesArtist(artist, c.artist) && (durationSec === null || withinSeconds(c, target, 5)));
  return best(candidates, target)?.track ?? null;
}

/** Pause the phone only after the desktop has actually started the matching track. */
export async function playRemoteSong(raw: unknown, positionMs: number): Promise<void> {
  const track = await resolveRemoteSong(raw);
  if (!track) throw new Error('No matching recording was found on this device. Send the audio file over LAN if available.');
  const player = usePlayer.getState();
  player.playTracks([track], 0, { title: 'Ciel Connect', type: 'other' });
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const state = usePlayer.getState();
    if (state.nowPlaying?.videoId === track.videoId && state.status === 'playing') {
      if (Number.isFinite(positionMs) && positionMs > 0) state.seek(positionMs / 1000);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('Desktop playback could not start. The phone was left playing.');
}
