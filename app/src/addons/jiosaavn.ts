import { getBridge } from '@/extension/bridge';
import type { JioSaavnTrack } from '@ciel/shared/bridge';
import type { Track } from '@/data/music/types';
import type { ResolvedAddonStream } from './resolve';

export const SAAVN_ID = 'jiosaavn';
export const saavnKey = (id: string) => 'src:jiosaavn::' + id;

export async function searchSaavn(query: string): Promise<Track[]> {
  const bridge = getBridge();
  if (!bridge) throw new Error('JioSaavn requires Ciel Desktop');
  const { tracks } = await bridge.call('addon.jiosaavnSearch', { query });
  return tracks.map((t: JioSaavnTrack) => ({
    videoId: saavnKey(t.id), title: t.title, artists: t.artist ? [{ name: t.artist, id: null }] : [],
    album: t.album ? { name: t.album, id: null } : null, thumbnail: t.artwork,
    durationSec: t.durationSec, explicit: t.explicit, index: null, plays: 'JioSaavn',
  }));
}

export async function streamSaavn(id: string): Promise<ResolvedAddonStream | null> {
  const bridge = getBridge();
  if (!bridge) return null;
  const { url, kbps } = await bridge.call('addon.jiosaavnStream', { id });
  return { url, transport: null, format: { codec: 'aac', kbps, sampleRateHz: null, bitDepth: null },
    durationSec: null, configId: SAAVN_ID, sourceName: 'JioSaavn', trackId: id, belowRequest: false };
}
