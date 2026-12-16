import { parseTrackKey } from '@/addons/resolve';
import { desktop } from '@/desktop';
import { getPlayhead, onTrackEnded, usePlayer } from '@/state/player';

/** Report completed NetEase plays only while a NetEase account is connected. */
export function startNeteaseScrobble() {
  const api = desktop?.netease;
  if (!api) return;
  onTrackEnded(() => {
    const track = usePlayer.getState().nowPlaying;
    const key = track && parseTrackKey(track.videoId);
    const seconds = getPlayhead()?.sec ?? 0;
    if (key?.configId === '@netease' && seconds >= 30)
      void api.scrobble(key.trackId, seconds).catch(() => undefined);
  });
}
