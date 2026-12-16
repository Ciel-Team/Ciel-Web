import { create } from 'zustand';
import type { MusicItem, Track } from './types';

type SavedItem = MusicItem & { kind: 'album' | 'artist' | 'playlist' };
interface GuestLibrary {
  tracks: Track[];
  items: SavedItem[];
  setTrack: (track: Track, saved: boolean) => void;
  setItem: (item: SavedItem, saved: boolean) => void;
}

const KEY = 'ciel:guest-library';
function read(): Pick<GuestLibrary, 'tracks' | 'items'> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<GuestLibrary>;
    return {
      tracks: Array.isArray(saved.tracks) ? saved.tracks.filter((t) => t && typeof t.videoId === 'string' && typeof t.title === 'string') : [],
      items: Array.isArray(saved.items) ? saved.items.filter((i) => i && typeof i.id === 'string' && ['album', 'artist', 'playlist'].includes(i.kind)) : [],
    };
  } catch { return { tracks: [], items: [] }; }
}

function persist(library: Pick<GuestLibrary, 'tracks' | 'items'>): void {
  localStorage.setItem(KEY, JSON.stringify(library));
}

/** Guest saves stay on this device when a YouTube account signs in or out. */
export const useGuestLibrary = create<GuestLibrary>((set, get) => ({
  ...read(),
  setTrack: (track, saved) => {
    const { tracks, items } = get();
    const rest = tracks.filter((t) => t.videoId !== track.videoId);
    const next = { tracks: saved ? [track, ...rest] : rest, items };
    persist(next);
    set(next);
  },
  setItem: (item, saved) => {
    const { tracks, items } = get();
    const rest = items.filter((i) => i.id !== item.id || i.kind !== item.kind);
    const next = { tracks, items: saved ? [item, ...rest] : rest };
    persist(next);
    set(next);
  },
}));

export type { SavedItem };
