import { useEffect, useMemo, useState } from 'react';
import type { ReplaySummary } from './model';

const requests = new Map<string, Promise<string | null>>();
function artistArt(name: string, id: string | null | undefined): Promise<string | null> {
  const key = id || name.trim().toLocaleLowerCase();
  let request = requests.get(key);
  if (!request) {
    request = import('@/data/music/api').then(async ({ fetchArtist, fetchSearch }) => {
      if (id) return (await fetchArtist(id)).heroImage;
      const results = await fetchSearch(name);
      const match = results.artists.find((item) => item.title.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase());
      return match?.thumbnail ?? null;
    }).catch(() => null);
    requests.set(key, request);
    if (requests.size > 50) requests.delete(requests.keys().next().value!);
  }
  return request;
}

/** Resolve real artist portraits for Replay's circular artwork when available. */
export function useReplayArtistArt(summary: ReplaySummary): ReplaySummary {
  const [art, setArt] = useState<Record<string, string | null>>({});
  const keys = JSON.stringify(summary.artists.slice(0, 5).map((row) =>
    [row.key, row.title, row.track.artistId ?? null, row.track.artistArtwork ?? null]));
  useEffect(() => {
    let active = true;
    const artists = JSON.parse(keys) as [string, string, string | null, string | null][];
    void Promise.all(artists.map(async ([key, name, id, existing]) => [key, existing ?? await artistArt(name, id)] as const))
      .then((entries) => { if (active) setArt(Object.fromEntries(entries)); });
    return () => { active = false; };
  }, [keys]);
  return useMemo(() => ({ ...summary, artists: summary.artists.map((row) => ({
    ...row, artwork: art[row.key] ?? null,
  })) }), [summary, art]);
}
