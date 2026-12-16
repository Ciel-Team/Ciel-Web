import type { TrackEntry } from '@ciel/shared/replay';
import type { Track } from './types';

/** Select one playable YouTube seed per artist across local listening months. */
export function rankRadioSeeds(rows: TrackEntry[], limit = 12): Track[] {
  const tracks = new Map<string, TrackEntry>();
  for (const row of rows) {
    if (!/^[A-Za-z0-9_-]{11}$/.test(row.id) || row.podcast) continue;
    const previous = tracks.get(row.id);
    tracks.set(row.id, previous
      ? { ...previous, plays: previous.plays + row.plays, ms: previous.ms + row.ms, last: Math.max(previous.last, row.last) }
      : { ...row });
  }
  const artists = new Set<string>();
  const result: Track[] = [];
  for (const row of [...tracks.values()].sort((a, b) => b.plays - a.plays || b.ms - a.ms || b.last - a.last || a.id.localeCompare(b.id))) {
    const artist = row.artist.trim().toLocaleLowerCase() || row.id;
    if (artists.has(artist)) continue;
    artists.add(artist);
    result.push({
      videoId: row.id, title: row.title, artists: row.artist ? [{ name: row.artist, id: row.artistId }] : [],
      album: row.album ? { name: row.album, id: row.albumId } : null,
      thumbnail: row.art, durationSec: null, explicit: false, index: null, plays: null,
    });
    if (result.length >= limit) break;
  }
  return limit > 0 ? result : [];
}
