import { create } from 'zustand';
import type { ArtistRef, MusicItem, Track } from '@/data/music/types';

const KEY = 'app.ciel.haze:own-library:v1';

interface Kept {
  /** Songs liked signed out, newest first. */
  liked: Track[];
  /** Albums and playlists saved signed out, newest first. */
  saved: MusicItem[];
  /** Followed artists, newest first. Signed in, they are followed on YouTube Music too. */
  followed: MusicItem[];
  /** The artists picked on the welcome: they shape Top picks alongside what you play. */
  picks: ArtistRef[];
}

const list = <T,>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

function load(): Kept {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    return { liked: list(value.liked), saved: list(value.saved), followed: list(value.followed), picks: list(value.picks) };
  } catch {
    return { liked: [], saved: [], followed: [], picks: [] };
  }
}

/**
 * Your library on this computer, as the phone's: signed out, likes, saves and follows stay here and fill
 * Library, so everything you can do online works without an account too.
 */
export const useOwnLibrary = create<Kept & {
  toggleLiked: (track: Track) => void;
  toggleSaved: (item: MusicItem) => void;
  setFollowed: (artist: MusicItem, followed: boolean) => void;
  setPicks: (picks: ArtistRef[]) => void;
}>((set, get) => {
  const keep = (change: Partial<Kept>) => {
    set(change);
    const { liked, saved, followed, picks } = get();
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ liked, saved, followed, picks }));
    } catch {
      /* Storage may be unavailable. */
    }
  };
  return {
    ...load(),
    toggleLiked: (track) => {
      const liked = get().liked;
      keep({ liked: liked.some((t) => t.videoId === track.videoId) ? liked.filter((t) => t.videoId !== track.videoId) : [track, ...liked] });
    },
    toggleSaved: (item) => {
      const saved = get().saved;
      keep({ saved: saved.some((i) => i.id === item.id) ? saved.filter((i) => i.id !== item.id) : [item, ...saved] });
    },
    setFollowed: (artist, followed) => {
      const rest = get().followed.filter((a) => a.id !== artist.id);
      keep({ followed: followed ? [artist, ...rest] : rest });
    },
    setPicks: (picks) => keep({ picks }),
  };
});

export interface LibraryView {
  grid: MusicItem[];
  tracks: Track[];
}

/** A Library section from what is kept on this computer; Recently Played and Made for You come from an account. */
export function ownSection(kept: Kept, section: string): LibraryView | null {
  switch (section) {
    case 'artists': return { grid: kept.followed, tracks: [] };
    case 'albums': return { grid: kept.saved.filter((item) => item.kind === 'album'), tracks: [] };
    case 'playlists': return { grid: kept.saved.filter((item) => item.kind === 'playlist'), tracks: [] };
    case 'songs': return { grid: [], tracks: kept.liked };
    default: return null;
  }
}

const snapshotKey = (section: string) => `app.ciel.haze:library-${section}:v1`;

/** Keeps the first page of a Library section that loaded, for that account only. */
export function rememberLibrary(owner: string, section: string, view: LibraryView) {
  try {
    window.localStorage.setItem(snapshotKey(section), JSON.stringify({ owner, grid: view.grid.slice(0, 200), tracks: view.tracks.slice(0, 500) }));
  } catch {
    /* Storage may be full or unavailable. */
  }
}

/** Offline, the Library section that last loaded for this account, if any. */
export function recallLibrary(owner: string, section: string): LibraryView | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(snapshotKey(section)) ?? 'null') as ({ owner?: string } & Partial<LibraryView>) | null;
    if (value?.owner !== owner) return null;
    return { grid: list(value.grid), tracks: list(value.tracks) };
  } catch {
    return null;
  }
}
