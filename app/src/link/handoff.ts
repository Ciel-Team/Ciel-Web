import { best, sharesArtist, withinSeconds } from '@/data/match/trackMatcher';
import { searchSongs } from '@/data/music/api';
import { getPlayhead, usePlayer } from '@/state/player';
import { readSong, wireSong } from './renderer';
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

/** Keep local playback running until the paired device confirms it is playing the song. */
export async function sendCurrentPlayback(call: (method: string, path: string, body?: unknown) => Promise<unknown>) {
  const player = usePlayer.getState();
  const track = player.queue[player.index]?.track;
  if (!track || !/^[\w-]{11}$/.test(track.videoId)) throw new Error('Choose a YouTube Music song to play on the other device.');
  const position = Math.round((getPlayhead()?.sec ?? 0) * 1000);
  await call('POST', '/play', { songs: [wireSong(track)], position });
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const state = await call('GET', '/now') as { playing?: boolean; song?: { id?: string; videoId?: string } };
    if (state.playing && (state.song?.videoId ?? state.song?.id) === track.videoId) {
      const local = usePlayer.getState();
      if (local.nowPlaying?.videoId === track.videoId && local.status === 'playing') local.togglePlay();
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('The other device did not confirm playback. Local playback was left unchanged.');
}
