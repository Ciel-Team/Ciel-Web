import { getPlayhead, onTrackEnded, usePlayer } from '@/state/player';
import { listenedDelta, playThreshold, type ReplaySession } from './model';
import { loadReplay, saveReplaySession, useReplay } from './store';

/** Records audible local playback independently of YouTube history sharing. */
export function startReplayRecorder(): () => void {
  void loadReplay();
  let session: ReplaySession | null = null;
  let anchor: { at: number; sec: number } | null = null;
  let savedMs = 0;
  let generation = useReplay.getState().generation;
  const save = () => {
    if (session && session.listenedMs > savedMs) {
      saveReplaySession(session);
      savedMs = session.listenedMs;
    }
  };
  const reset = () => { save(); session = null; anchor = null; savedMs = 0; };
  function sample() {
    const state = usePlayer.getState();
    const currentGeneration = useReplay.getState().generation;
    if (generation !== currentGeneration) {
      session = null; anchor = null; savedMs = 0; generation = currentGeneration;
    }
    const track = state.nowPlaying;
    if (!track || (session && session.videoId !== track.videoId)) reset();
    const head = getPlayhead();
    if (!track || state.status !== 'playing' || !head || head.paused) {
      anchor = null;
      save();
      return;
    }
    if (!session) {
      const entry = state.queue[state.index]?.track;
      session = {
        id: crypto.randomUUID(), videoId: track.videoId, title: track.title, artist: track.artist,
        artistId: entry?.artists.length === 1 ? entry.artists[0]?.id ?? null : null,
        album: entry?.album?.name ?? null, albumId: entry?.album?.id ?? null,
        artwork: track.artworkUrl, durationSec: track.durationSec, startedAt: Date.now(),
        listenedMs: 0, counted: false,
      };
    }
    const at = performance.now();
    if (anchor) session.listenedMs += listenedDelta(at - anchor.at, anchor.sec, head.sec);
    anchor = { at, sec: head.sec };
    session.counted ||= session.listenedMs >= playThreshold(session.durationSec);
    if (session.listenedMs - savedMs >= 5000) save();
  }
  sample();
  const timer = setInterval(sample, 2000);
  const off = usePlayer.subscribe((s, previous) => {
    if (s.nowPlaying?.videoId !== previous.nowPlaying?.videoId || s.status !== previous.status) sample();
  });
  const ended = onTrackEnded(reset);
  const onHide = () => { if (document.visibilityState === 'hidden') { sample(); save(); } };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', save);
  return () => {
    clearInterval(timer); off(); ended(); reset();
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', save);
  };
}
