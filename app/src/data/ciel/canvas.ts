import { useQuery } from '@tanstack/react-query';
import { metered, useReducedMotion } from '@/data/spotify/canvas';
import { usePlayer } from '@/state/player';

const CANVAS_ORIGINS = ['https://listen.ciel.party', 'https://ciel-listen-gateway.dimmhaze.workers.dev'];

export type CanvasTarget = { kind: 'song' | 'album' | 'artist'; id: string };

/** Prefer the song's canvas, then its album, then its first credited artist. */
export function canvasTargets(videoId?: string | null, albumId?: string | null, artistId?: string | null): CanvasTarget[] {
  const targets: CanvasTarget[] = [];
  if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)) targets.push({ kind: 'song', id: videoId });
  if (albumId && /^[A-Za-z0-9_-]{1,128}$/.test(albumId)) targets.push({ kind: 'album', id: albumId });
  if (artistId && /^[A-Za-z0-9_-]{1,128}$/.test(artistId)) targets.push({ kind: 'artist', id: artistId });
  return targets;
}

export async function findCielCanvas(targets: CanvasTarget[], fetcher: typeof fetch = fetch, signal?: AbortSignal): Promise<string | null> {
  for (const target of targets) {
    let foundResponse = false;
    for (const origin of CANVAS_ORIGINS) {
      const url = `${origin}/canvas/${target.kind}/${target.id}.mp4`;
      try {
        const response = await fetcher(url, { method: 'HEAD', signal });
        if (response.ok) return url;
        if (response.status === 404) { foundResponse = true; break; }
      } catch (error) {
        if (signal?.aborted) throw error;
      }
    }
    if (!foundResponse) throw new Error('Ciel Canvas is temporarily unavailable.');
  }
  return null;
}

export function useCielCanvas(enabled = true): string | null {
  const videoId = usePlayer((s) => s.nowPlaying?.videoId);
  const albumId = usePlayer((s) => s.queue[s.index]?.track.videoId === s.nowPlaying?.videoId ? s.queue[s.index]?.track.album?.id : null);
  const artistId = usePlayer((s) => s.queue[s.index]?.track.videoId === s.nowPlaying?.videoId ? s.queue[s.index]?.track.artists[0]?.id : null);
  const still = useReducedMotion();
  const targets = canvasTargets(videoId, albumId, artistId);
  const allowed = enabled && !still && !metered() && targets.length > 0;
  const query = useQuery({
    queryKey: ['ciel', 'canvas', videoId, albumId, artistId],
    queryFn: ({ signal }) => findCielCanvas(targets, fetch, signal),
    enabled: allowed,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: false,
  });
  return allowed ? (query.data ?? null) : null;
}
