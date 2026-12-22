import { motionPreference } from '@/lib/motion';
import type { SpotifyAuthState } from '@ciel/shared/bridge';
import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { spotifyAuthQueryKey, useSpotifySignedIn } from '@/extension/useSpotifyAuth';
import { queryClient } from '@/lib/queryClient';
import { usePlayer } from '@/state/player';
import { fetchCanvas } from './api';

/** Spotify settings kept by this page: whether to show Canvas at all. */
export const useSpotifySettings = create<{ canvas: boolean; setCanvas: (on: boolean) => void }>()(
  persist((set) => ({ canvas: true, setCanvas: (canvas) => set({ canvas }) }), { name: 'ciel:spotify', version: 1 }),
);

const reducedMotion = typeof matchMedia === 'function' ? motionPreference : null;
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      reducedMotion?.addEventListener('change', onChange);
      return () => reducedMotion?.removeEventListener('change', onChange);
    },
    () => reducedMotion?.matches ?? false,
  );
}

/** Save-Data, or a cellular link where the browser says so (Network Information API, Chromium only). */
export function metered(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; type?: string } }).connection;
  return !!connection?.saveData || connection?.type === 'cellular';
}

const canvasKey = (videoId: string) => ['spotify', 'data', 'canvas', videoId] as const;

/** Share only the clip already matched by the player, without delaying the clipboard write. */
export function cachedSpotifyCanvas(videoId: string): string | null {
  const auth = queryClient.getQueryData<SpotifyAuthState>(spotifyAuthQueryKey);
  if (!auth?.connected || !auth.signedIn || !useSpotifySettings.getState().canvas || reducedMotion?.matches || metered()) {
    return null;
  }
  return queryClient.getQueryData<string | null>(canvasKey(videoId)) ?? null;
}

/**
 * The playing track's Canvas (prompt §7.1): looked up only when it can be
 * shown — signed in to Spotify, the setting on, no reduced motion, and not on
 * a metered connection — and only once per track.
 */
export function useCanvas(): string | null {
  const signedIn = useSpotifySignedIn();
  const enabled = useSpotifySettings((s) => s.canvas);
  const still = useReducedMotion();
  const track = usePlayer((s) => s.nowPlaying);
  const allowed = signedIn && enabled && !still && !metered();
  const query = useQuery({
    queryKey: canvasKey(track?.videoId ?? ''),
    queryFn: ({ signal }) => {
      const { queue, index } = usePlayer.getState();
      const row = queue[index]?.track;
      return fetchCanvas({ ...track!, album: row?.videoId === track!.videoId ? row.album?.name : null }, signal);
    },
    enabled: allowed && !!track?.title,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: 1,
  });
  return allowed && track ? (query.data ?? null) : null;
}
