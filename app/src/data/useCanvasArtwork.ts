import { useCallback, useEffect, useState } from 'react';
import { useCielCanvas } from '@/data/ciel/canvas';
import { useCanvas as useSpotifyCanvas } from '@/data/spotify/canvas';
import { usePlayer } from '@/state/player';

/** Prefer the enabled Spotify clip, then try Ciel's artwork if it cannot play. */
export function useCanvasArtwork() {
  const trackId = usePlayer((s) => s.nowPlaying?.videoId ?? '');
  const spotify = useSpotifyCanvas();
  const [failed, setFailed] = useState<{ trackId: string; urls: string[] }>({ trackId, urls: [] });
  useEffect(() => { setFailed({ trackId, urls: [] }); }, [trackId]);
  const failures = failed.trackId === trackId ? failed.urls : [];
  const ciel = useCielCanvas(!spotify || failures.includes(spotify));
  const url = [spotify, ciel].find((candidate) => candidate && !failures.includes(candidate)) ?? null;
  const onError = useCallback(() => {
    if (url) setFailed((previous) => ({
      trackId, urls: [...(previous.trackId === trackId ? previous.urls : []), url],
    }));
  }, [trackId, url]);
  return { url, onError };
}
