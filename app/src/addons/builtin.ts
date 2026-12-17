import { create } from 'zustand';
import { best, sharesArtist, withinSeconds, type MatchTarget } from '@/data/match/trackMatcher';
import { desktop } from '@/desktop';
import type { ResolvedAddonStream } from './resolve';

interface BuiltinSources {
  youtube: boolean;
  jiosaavn: boolean;
  netease: boolean;
  set: (source: 'youtube' | 'jiosaavn' | 'netease', enabled: boolean) => void;
}
const key = 'ciel:builtin-sources';
function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<BuiltinSources>;
    return { youtube: saved.youtube !== false, jiosaavn: saved.jiosaavn === true, netease: saved.netease === true };
  } catch { return { youtube: true, jiosaavn: false, netease: false }; }
}
export const useBuiltinSources = create<BuiltinSources>((set, get) => ({
  ...read(),
  set: (source, enabled) => {
    set({ [source]: enabled });
    const { youtube, jiosaavn, netease } = get();
    try { localStorage.setItem(key, JSON.stringify({ youtube, jiosaavn, netease })); } catch { /* Storage may be unavailable. */ }
  },
}));

/** Match an optional catalogue to the same recording before requesting its stream. */
export async function builtinStreamFor(target: MatchTarget, signal?: AbortSignal, exclude?: string | null): Promise<ResolvedAddonStream | null> {
  const prefs = useBuiltinSources.getState();
  const providers = [
    { id: '@jiosaavn', name: 'JioSaavn', enabled: prefs.jiosaavn, api: desktop?.jiosaavn },
    { id: '@netease', name: 'NetEase Cloud Music', enabled: prefs.netease, api: desktop?.netease },
  ];
  if (!target.title || !target.artist || target.isVideo) return null;
  for (const provider of providers) {
    if (!provider.enabled || !provider.api || provider.id === exclude || signal?.aborted) continue;
    try {
      const songs = await provider.api.search(target.title + ' ' + target.artist);
      if (signal?.aborted) return null;
      const candidates = songs.map((s) => ({ ...s, artist: s.artists.join(', ') }))
        .filter((s) => sharesArtist(target.artist!, s.artist) &&
          (target.durationSec == null || withinSeconds({ ...s, album: s.album || null }, target, 5)));
      const match = best(candidates.map((s) => ({ ...s, album: s.album || null })), target);
      if (!match) continue;
      const stream = await provider.api.stream(match.id);
      if (!stream || signal?.aborted) continue;
      return { url: stream.url, transport: null,
        format: { codec: 'codec' in stream && typeof stream.codec === 'string' ? stream.codec : provider.id === '@jiosaavn' ? 'aac' : null,
          kbps: stream.kbps, sampleRateHz: null, bitDepth: null },
        durationSec: match.durationSec, configId: provider.id, sourceName: provider.name, trackId: match.id, belowRequest: false };
    } catch { /* An unavailable catalogue must not prevent the next source from playing. */ }
  }
  return null;
}
