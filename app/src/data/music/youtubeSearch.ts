import type { Track } from './types';

type Row = Record<string, unknown>;
const object = (value: unknown): Row | null => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Row : null;
function text(value: unknown): string {
  const row = object(value);
  if (!row) return '';
  if (typeof row.simpleText === 'string') return row.simpleText;
  return Array.isArray(row.runs) ? row.runs.map((run: unknown) => {
    const part = object(run)?.text;
    return typeof part === 'string' ? part : '';
  }).join('') : '';
}
function seconds(value: string): number | null {
  if (!/^\d+(?::\d{2}){1,2}$/.test(value)) return null;
  return value.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

/** Parse regular YouTube results, retaining playable videos in their ranked order. */
export function parseYouTubeVideos(root: unknown): Track[] {
  const videos: Track[] = [];
  const seen = new Set<string>();
  function walk(value: unknown, depth: number): void {
    if (depth > 40 || videos.length >= 50 || !value || typeof value !== 'object') return;
    if (Array.isArray(value)) { for (const item of value) walk(item, depth + 1); return; }
    for (const [key, child] of Object.entries(value)) {
      if (key !== 'videoRenderer') { walk(child, depth + 1); continue; }
      const row = object(child);
      const id = row?.videoId;
      const title = text(row?.title);
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(id) || !title || seen.has(id)) continue;
      seen.add(id);
      const thumbnails = object(row?.thumbnail)?.thumbnails;
      const last = Array.isArray(thumbnails) ? object(thumbnails.at(-1))?.url : null;
      const author = text(row?.ownerText) || text(row?.shortBylineText);
      videos.push({
        videoId: id, title, artists: author ? [{ name: author, id: null }] : [],
        album: null, durationSec: seconds(text(row?.lengthText)), explicit: false,
        thumbnail: typeof last === 'string' && /^https:\/\//.test(last) ? last : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        index: null, plays: null,
      });
    }
  }
  walk(root, 0);
  return videos;
}

export async function searchYouTube(query: string): Promise<Track[]> {
  const { getInnertube } = await import('@/playback/youtube/innertube');
  const yt = await getInnertube();
  const response = await yt.actions.execute('/search', { query, parse: false });
  if (!response.success || !object(response.data)?.contents) throw new Error('YouTube returned no search page.');
  return parseYouTubeVideos(response.data);
}
