import type { Track } from '@/data/music/types';
import { desktop } from '@/desktop';

const INDEX = 'ciel:download-index:v1';
const SYNC = 'ciel:link-sync-downloads';
interface Entry { track: Track; path: string }

function entries(): Entry[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(INDEX) ?? '[]');
    return Array.isArray(data) ? data.filter((e): e is Entry =>
      !!e && typeof e.path === 'string' && typeof e.track?.videoId === 'string') .slice(0, 5000) : [];
  } catch { return []; }
}
export function recordDownload(track: Track, path: string) {
  const all = entries().filter((e) => e.track.videoId !== track.videoId);
  try { localStorage.setItem(INDEX, JSON.stringify([{ track, path }, ...all].slice(0, 5000))); } catch { /* The file was still saved. */ }
}
export async function downloadedTracks(): Promise<Track[]> {
  if (!desktop?.downloads?.existing) return [];
  const all = entries();
  const exists = await desktop.downloads.existing(all.map((e) => e.path));
  const present = all.filter((_, i) => exists[i]);
  localStorage.setItem(INDEX, JSON.stringify(present));
  return present.map((e) => e.track);
}
export function syncDownloadsEnabled() { return localStorage.getItem(SYNC) === 'true'; }
export function setSyncDownloads(enabled: boolean) { localStorage.setItem(SYNC, String(enabled)); }

/** Each device fetches its own copy. Existing files and repeated requests are skipped. */
const pending = new Set<string>();
export async function syncDownloads(tracks: Track[], download: (track: Track) => Promise<void>) {
  if (!syncDownloadsEnabled()) return;
  const have = new Set((await downloadedTracks()).map((t) => t.videoId));
  const queue: Track[] = [];
  for (const track of tracks) {
    const id = track.videoId;
    if (!/^[\w-]{11}$/.test(id) || have.has(id) || pending.has(id)) continue;
    pending.add(id);
    queue.push(track);
    if (queue.length === 500) break;
  }
  try {
    for (const track of queue) {
      if (!syncDownloadsEnabled()) break;
      await download(track);
    }
  } finally {
    for (const track of queue) pending.delete(track.videoId);
  }
}
