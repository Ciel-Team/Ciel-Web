import { isPortable, QUEUE_AHEAD, QUEUE_BEHIND } from '@ciel/shared/connect';

/** Maps a local queue to the playable tracks in a Connect window. */
export function queueWindow(ids: string[], index: number): { index: number; positions: number[] } {
  if (index < 0 || index >= ids.length) return { index: -1, positions: [] };
  const start = Math.max(0, index - QUEUE_BEHIND);
  const end = Math.min(ids.length, index + QUEUE_AHEAD + 1);
  const positions: number[] = [];
  for (let i = start; i < end; i++) if (isPortable(ids[i]!)) positions.push(i);
  return { index: positions.indexOf(index), positions };
}
