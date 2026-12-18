import { useEffect } from 'react';
import { isAiHidden, isYouTubeId, useAiMusic, youtubeLabelsAi } from '@/state/aiMusic';
import { usePlayer } from '@/state/player';

const checks = new Map<string, Promise<boolean>>();
function checkDisclosure(id: string): Promise<boolean> {
  let check = checks.get(id);
  if (!check) {
    check = (async () => {
      const { getMusicClient } = await import('@/playback/youtube/innertube');
      const yt = await getMusicClient();
      const response = await yt.actions.execute('/next', { videoId: id, client: 'WEB', parse: false });
      return youtubeLabelsAi(response.data);
    })().catch((error: unknown) => { checks.delete(id); throw error; });
    checks.set(id, check);
  }
  return check;
}

/** Check YouTube's disclosure when music filtering is enabled, and skip autoplay suggestions. */
export function AiMusicPlaybackCheck() {
  const entry = usePlayer((s) => s.queue[s.index]);
  const playing = usePlayer((s) => s.status === 'playing');
  const hasNext = usePlayer((s) => s.index + 1 < s.queue.length);
  const prefs = useAiMusic();
  useEffect(() => {
    if (!entry || !playing) return;
    const skip = () => {
      const player = usePlayer.getState();
      if (entry.tier === 'autoplay' && player.queue[player.index]?.entryId === entry.entryId &&
          player.index + 1 < player.queue.length) player.next();
    };
    if (isAiHidden(entry.track, prefs)) { if (hasNext) skip(); return; }
    const id = entry.track.videoId;
    if (!prefs.hideAll || !isYouTubeId(id)) return;
    let active = true;
    void checkDisclosure(id).then((labeled) => {
      if (!active || !labeled) return;
      useAiMusic.getState().markLabeled(id);
    }).catch(() => {});
    return () => { active = false; };
  }, [entry, playing, hasNext, prefs]);
  return null;
}
