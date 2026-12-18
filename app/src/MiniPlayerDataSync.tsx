import { useEffect, useState } from 'react';
import { desktop, type MiniPlayerPanel } from '@/desktop';
import { useLyrics } from '@/lyrics/useLyrics';
import { useLyricsSettings } from '@/lyrics/settings';
import { usePlayer } from '@/state/player';

/** Supplies the floating window with the same queue and lyrics as the main player. */
export function MiniPlayerDataSync() {
  const [panel, setPanel] = useState<MiniPlayerPanel>(null);
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const lyrics = useLyrics(panel === 'lyrics');
  const offsetMs = useLyricsSettings((s) => s.offsetMs);
  useEffect(() => desktop?.miniPlayer?.onPanel(setPanel), []);
  useEffect(() => {
    const api = desktop?.miniPlayer;
    if (!api || !panel) return;
    if (panel === 'queue') {
      const start = Math.max(0, index);
      api.updatePanel({
        kind: 'queue',
        items: queue.slice(start, start + 200).map(({ track }, i) => ({
          index: start + i, title: track.title,
          artist: track.artists.map((artist) => artist.name).filter(Boolean).join(', '),
          current: start + i === index,
        })),
      });
    } else {
      api.updatePanel({
        kind: 'lyrics', status: lyrics.isPending ? 'loading' : lyrics.data ? 'ready' : 'empty',
        synced: lyrics.data?.synced ?? false, offsetMs,
        lines: lyrics.data?.lines.map(({ timeMs, text }) => ({ timeMs, text })) ?? [],
      });
    }
  }, [panel, queue, index, lyrics.data, lyrics.isPending, offsetMs]);
  return null;
}
