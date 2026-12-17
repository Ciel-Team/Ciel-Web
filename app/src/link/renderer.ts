import { useGuestLibrary } from '@/data/music/guestLibrary';
import type { MusicItem, Track } from '@/data/music/types';
import { getPlayhead, usePlayer } from '@/state/player';
import { useParty } from '@/party/listenTogether';
import { downloadedTracks, syncDownloads } from '@/playback/downloadIndex';
import { downloadTrack } from '@/playback/download';

interface LinkApi {
  snapshot(): Promise<LinkSnapshot>;
  open(): Promise<LinkSnapshot>;
  close(): Promise<LinkSnapshot>;
  stopDiscovery(): Promise<void>;
  pair(host: string, port: number, code: string): Promise<LinkSnapshot>;
  forget(id: string): Promise<LinkSnapshot>;
  sharing(value: boolean): Promise<LinkSnapshot>;
  fileSharing(value: boolean): Promise<LinkSnapshot>;
  forgetAudio(id: string): Promise<LinkSnapshot>;
  importAudio(): Promise<LinkSnapshot>;
  bluetooth(): Promise<boolean>;
  relay(value: boolean): Promise<LinkSnapshot>;
  call(id: string, method: string, path: string, body?: unknown): Promise<unknown>;
  respond(id: string, value: unknown, error?: string): Promise<void>;
  onRequest(cb: (request: { id: string; path: string; body: unknown }) => void): () => void;
}
export interface LinkSnapshot {
  id: string; name: string; sharing: boolean; fileSharing: boolean; audio: { id: string; name: string }[]; relay: boolean;
  pairing: { code: string; host: string | null; port: number; hosts: string[] } | null;
  devices: { id: string; name: string; kind: string; host: string | null; port: number; at: number; connected?: boolean }[];
  nearby: { id: string; name: string; kind: string; host: string; port: number }[];
}
export const linkApi = typeof window === 'undefined' ? null :
  (window as unknown as { cielDesktop?: { link?: LinkApi } }).cielDesktop?.link ?? null;

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => v && typeof v === 'object' && !Array.isArray(v) ? v as Obj : {};
const str = (v: unknown): string => typeof v === 'string' ? v.slice(0, 4096) : '';
const array = (v: unknown): unknown[] => Array.isArray(v) ? v.slice(0, 5000) : [];

export function wireSong(t: Track) {
  const seconds = t.durationSec == null ? null : Math.floor(t.durationSec);
  return { videoId: t.videoId, id: t.videoId, title: t.title, artist: t.artists.map((a) => a.name).join(', '),
    artists: t.artists, artistId: t.artists[0]?.id, thumbnailUrl: t.thumbnail, duration: seconds ?? -1,
    durationText: seconds == null ? undefined : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
    albumId: t.album?.id, albumName: t.album?.name };
}
export function readSong(raw: unknown): Track | null {
  const v = obj(raw);
  const id = str(v.videoId) || str(v.id);
  if (!id || !/^[\w-]{11}$/.test(id)) return null;
  const artists = array(v.artists).map(obj).map((a) => ({ name: str(a.name), id: str(a.id) || null })).filter((a) => a.name);
  const artist = str(v.artist);
  const thumbnail = str(v.thumbnailUrl);
  const durationText = str(v.durationText).match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  const parsedDuration = durationText ? durationText[3]
    ? Number(durationText[1]) * 3600 + Number(durationText[2]) * 60 + Number(durationText[3])
    : Number(durationText[1]) * 60 + Number(durationText[2]) : null;
  const duration = typeof v.duration === 'number' && v.duration > 0 ? v.duration : parsedDuration;
  return { videoId: id, title: str(v.title) || id, artists: artists.length ? artists : artist ? [{ name: artist, id: str(v.artistId) || null }] : [],
    album: str(v.albumName) ? { name: str(v.albumName), id: str(v.albumId) || null } : null,
    thumbnail: /^https?:\/\//i.test(thumbnail) ? thumbnail : null, durationSec: duration, explicit: false, index: null, plays: null };
}
const PLAYLISTS = 'ciel:link-playlists';
export interface LocalList { id: string; title: string; songs: Track[] }
export function localLists(): LocalList[] {
  try { return array(JSON.parse(localStorage.getItem(PLAYLISTS) ?? '[]')) as LocalList[]; } catch { return []; }
}
function saveLists(lists: LocalList[]) {
  localStorage.setItem(PLAYLISTS, JSON.stringify(lists));
  for (const list of lists) {
    const item: MusicItem & { kind: 'playlist' } = { kind: 'playlist', id: 'local:offline:' + list.id,
      title: list.title, subtitle: 'Local playlist', artists: [], album: null, thumbnail: list.songs[0]?.thumbnail ?? null,
      wide: false, durationSec: null, explicit: false };
    useGuestLibrary.getState().setItem(item, true);
  }
}
export function putLocalList(list: LocalList) {
  const lists = localLists().filter((l) => l.id !== list.id);
  saveLists([...lists, list]);
}
export function removeLocalList(id: string) {
  saveLists(localLists().filter((l) => l.id !== id));
  const guest = useGuestLibrary.getState();
  const item = guest.items.find((i) => i.kind === 'playlist' && i.id === 'local:offline:' + id);
  if (item) guest.setItem(item, false);
}
export async function exportLibrary() {
  const { tracks, items } = useGuestLibrary.getState();
  const shelf = (i: MusicItem) => ({ browseId: i.id, title: i.title, subtitle: i.subtitle, thumbnailUrl: i.thumbnail });
  return {
    playlists: [{ id: 'liked', title: 'Liked songs', songs: tracks.map(wireSong) },
      ...localLists().map((l) => ({ id: l.id, title: l.title, songs: l.songs.map(wireSong) }))],
    saved: items.filter((i) => i.kind === 'album' || i.kind === 'playlist' && !i.id.startsWith('local:offline:')).map(shelf),
    followed: items.filter((i) => i.kind === 'artist').map(shelf), downloads: (await downloadedTracks()).map(wireSong),
  };
}
export function mergeLibrary(raw: unknown): void {
  const v = obj(raw);
  const downloads = array(v.downloads).map(readSong).filter((t): t is Track => t !== null);
  void syncDownloads(downloads, downloadTrack).catch(() => undefined);
  const store = useGuestLibrary.getState();
  const lists = localLists();
  for (const row of array(v.playlists).map(obj)) {
    const id = str(row.id); if (!id || id.length > 100) continue;
    const songs = array(row.songs).map(readSong).filter((s): s is Track => s !== null);
    if (id === 'liked') {
      for (const song of songs) if (!useGuestLibrary.getState().tracks.some((t) => t.videoId === song.videoId)) store.setTrack(song, true);
    } else {
      const existing = lists.find((l) => l.id === id);
      const merged = [...(existing?.songs ?? [])];
      for (const song of songs) if (!merged.some((t) => t.videoId === song.videoId)) merged.push(song);
      if (existing) existing.songs = merged;
      else lists.push({ id, title: str(row.title) || 'Playlist', songs: merged });
    }
  }
  if (lists.length) saveLists(lists);
  for (const [field, artist] of [['saved', false], ['followed', true]] as const) {
    for (const row of array(v[field]).map(obj)) {
      const id = str(row.browseId); if (!id) continue;
      const kind = artist ? 'artist' : id.startsWith('MPREb_') ? 'album' : 'playlist';
      const current = useGuestLibrary.getState();
      if (current.items.some((i) => i.kind === kind && i.id === id)) continue;
      const thumb = str(row.thumbnailUrl);
      current.setItem({ kind, id, title: str(row.title) || id, subtitle: str(row.subtitle), artists: [], album: null,
        thumbnail: /^https?:\/\//i.test(thumb) ? thumb : null, wide: false, durationSec: null, explicit: false }, true);
    }
  }
}
function handle(path: string, raw: unknown): unknown {
  const body = obj(raw);
  const player = usePlayer.getState();
  if (path === '/library.json') return exportLibrary();
  if (path === '/library') { mergeLibrary(raw); return {}; }
  if (path === '/now') {
    const track = player.queue[player.index]?.track;
    const head = getPlayhead();
    return { playing: player.status === 'playing', position: Math.round((head?.sec ?? 0) * 1000),
      duration: Math.round((track?.durationSec ?? 0) * 1000), index: player.index,
      ...(track && { song: wireSong(track) }), upNext: player.queue.slice(player.index + 1, player.index + 26).map((e, i) => ({ index: player.index + i + 1, song: wireSong(e.track) })),
      liked: !!track && useGuestLibrary.getState().tracks.some((t) => t.videoId === track.videoId), shuffle: player.shuffle,
      repeat: player.repeat === 'off' ? 0 : 1, volume: player.muted ? 0 : player.volume, style: 'FLAGSHIP', styles: [] };
  }
  if (useParty.getState().code) throw new Error('Ciel is in a Listen Together party.');
  if (path === '/control') {
    switch (body.action) {
      case 'play': if (player.status !== 'playing') player.togglePlay(); break;
      case 'pause': if (player.status === 'playing') player.togglePlay(); break;
      case 'toggle': player.togglePlay(); break;
      case 'next': player.next(); break;
      case 'previous': player.previous(); break;
      case 'seek': if (typeof body.position === 'number' && Number.isFinite(body.position)) player.seek(Math.max(0, body.position / 1000)); break;
      case 'shuffle': if (typeof body.value === 'boolean' ? body.value !== player.shuffle : true) player.toggleShuffle(); break;
      case 'repeat': {
        const target = body.value === 0 ? 'off' : 'all';
        for (let i = 0; i < 3 && usePlayer.getState().repeat !== target; i++) player.cycleRepeat();
        break;
      }
      case 'volume': if (typeof body.value === 'number' && Number.isFinite(body.value)) player.setVolume(body.value); break;
      default: throw new Error('Unknown control.');
    }
    return {};
  }
  if (path === '/play' || path === '/queue' || path === '/next') {
    if (path === '/play' && body.handoff === true) {
      const song = array(body.songs)[0];
      if (!song) throw new Error('No song to play.');
      return import('./handoff').then(({ playRemoteSong }) =>
        playRemoteSong(song, typeof body.position === 'number' ? body.position : 0)).then(() => ({}));
    }
    const songs = array(body.songs).map(readSong).filter((t): t is Track => t !== null);
    if (!songs.length) throw new Error('No playable songs.');
    if (path === '/play') {
      const index = typeof body.index === 'number' ? Math.max(0, Math.min(songs.length - 1, Math.floor(body.index))) : 0;
      player.playTracks(songs, index, { title: 'Link', type: 'other' });
      if (typeof body.position === 'number' && body.position > 0) player.seek(body.position / 1000);
    } else if (path === '/next') player.playNext(songs);
    else player.addToQueue(songs);
    return {};
  }
  throw new Error('Unknown Link request.');
}
export function startLinkRenderer() {
  if (!linkApi) return;
  linkApi.onRequest(({ id, path, body }) => {
    void Promise.resolve().then(() => handle(path, body)).then(
      (value) => linkApi.respond(id, value),
      (error: unknown) => linkApi.respond(id, null, error instanceof Error ? error.message : 'Link request failed.'),
    );
  });
}
