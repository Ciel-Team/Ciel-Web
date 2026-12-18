import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Pause, Play, Volume2, VolumeX, X } from '@/components/icons/UiIcons';
import { containTabFocus } from '@/components/focus';
import { sizedArtwork } from '@/lib/artwork';
import { useParty } from '@/party/listenTogether';
import { usePlayer } from '@/state/player';
import { storyPages, storyTrack, type StoryPage } from './cards';
import { formatListening, PERIOD_LABELS, type ReplaySummary } from './model';

const PAGE_MS = 15_000;
const SOUND_KEY = 'ciel:replay-sound';

function soundPreference(): boolean {
  try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; }
}

function storyText(summary: ReplaySummary, page: StoryPage): { title: string; detail: string } {
  const song = summary.songs[0], artist = summary.artists[0], album = summary.albums[0];
  switch (page) {
    case 'intro': return { title: 'Your Ciel Replay', detail: `Your listening · ${PERIOD_LABELS[summary.period]}` };
    case 'minutes': return { title: `${Math.floor(summary.totalMs / 60_000).toLocaleString()} minutes`, detail: 'Time spent listening' };
    case 'songs': return { title: song?.title ?? 'Top songs', detail: song?.subtitle ?? 'Your most-listened songs' };
    case 'artists': return { title: artist?.title ?? 'Top artists', detail: artist ? formatListening(artist.ms) : 'Your top artists' };
    case 'albums': return { title: album?.title ?? 'Top albums', detail: album?.subtitle ?? 'Your top albums' };
    case 'habits': return { title: `${summary.songs.length} songs`, detail: `Across ${summary.artists.length} artists` };
    case 'summary': return { title: 'Your listening recap', detail: `${summary.plays.toLocaleString()} plays · ${formatListening(summary.totalMs)}` };
  }
}

export function ReplayStory({ summary, start, onClose }: {
  summary: ReplaySummary; start: StoryPage; onClose: () => void;
}) {
  const pages = storyPages(summary);
  const [index, setIndex] = useState(Math.max(0, pages.indexOf(start)));
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(soundPreference);
  const [soundError, setSoundError] = useState(false);
  const [retry, setRetry] = useState(0);
  const inParty = useParty((s) => !!s.code);
  const dialog = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const ready = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const original = useRef<string | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const page = pages[index] ?? 'intro';
  const track = storyTrack(summary, page);
  const text = storyText(summary, page);

  const restore = useCallback(() => {
    const id = original.current;
    original.current = null;
    const player = usePlayer.getState();
    if (id && !useParty.getState().code && player.nowPlaying?.videoId === id && player.status === 'paused') {
      player.togglePlay();
    }
  }, []);
  const step = useCallback((delta: number) => {
    setIndex((i) => Math.max(0, Math.min(pages.length - 1, i + delta)));
    setProgress(0);
  }, [pages.length]);
  const playPreview = useCallback(async (element: HTMLAudioElement) => {
    const player = usePlayer.getState();
    if (useParty.getState().code) return false;
    if (player.status === 'playing' || player.status === 'buffering') {
      original.current ??= player.nowPlaying?.videoId ?? null;
      player.togglePlay();
    }
    try { await element.play(); return true; }
    catch { setSoundError(true); restore(); return false; }
  }, [restore]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeRef.current(); }
      else if (e.key === 'Tab' && dialog.current) containTabFocus(dialog.current, e);
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); e.stopPropagation(); step(e.key === 'ArrowRight' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      restore();
      if (previous?.isConnected) previous.focus();
    };
  }, [restore, step]);

  useEffect(() => {
    if (paused) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now(), delta = now - last;
      last = now;
      setProgress((p) => Math.min(1, p + delta / PAGE_MS));
    }, 100);
    return () => clearInterval(timer);
  }, [paused, index]);
  useEffect(() => {
    if (progress < 1) return;
    if (index < pages.length - 1) step(1); else setPaused(true);
  }, [progress, index, pages.length, step]);

  useEffect(() => {
    if (!sound || inParty || !track) { restore(); return; }
    let active = true;
    let engine: import('@/playback/youtube/engine').YouTubeEngine | null = null;
    let fade: ReturnType<typeof setInterval> | undefined;
    const element = new Audio();
    element.crossOrigin = 'anonymous';
    audio.current = element;
    setSoundError(false);
    const start = async () => {
      try {
        const { YouTubeEngine } = await import('@/playback/youtube/engine');
        if (!active) return;
        engine = new YouTubeEngine(element);
        const startSec = Math.max(0, Math.min(track.durationSec * 0.3, track.durationSec - 15));
        await engine.load(track.videoId, { startSec, autoplay: false,
          meta: { title: track.title, artist: track.artist, album: track.album,
            durationSec: track.durationSec || null, artworkUrl: track.artwork } });
        if (!active) return;
        ready.current = true;
        if (pausedRef.current) return;
        const player = usePlayer.getState();
        element.volume = 0;
        if (!await playPreview(element)) return;
        if (!active) { element.pause(); return; }
        const target = player.muted ? 0 : Math.min(1, player.volume * 0.75);
        let level = 0;
        fade = setInterval(() => {
          level = Math.min(target, level + target / 10);
          element.volume = level;
          if (level >= target) clearInterval(fade);
        }, 40);
      } catch {
        if (active) { setSoundError(true); restore(); }
      }
    };
    void start();
    return () => {
      active = false;
      ready.current = false;
      clearInterval(fade);
      element.pause();
      if (audio.current === element) audio.current = null;
      void engine?.stop().catch(() => {});
    };
  }, [track?.videoId, track?.durationSec, sound, inParty, retry, restore, playPreview]);

  useEffect(() => {
    if (paused) audio.current?.pause();
  }, [paused]);

  const toggleSound = () => {
    setSound((on) => {
      try { localStorage.setItem(SOUND_KEY, on ? 'off' : 'on'); } catch { /* Storage may be disabled. */ }
      return !on;
    });
  };
  const resumePreview = () => {
    const element = audio.current;
    if (!ready.current || !element) { setRetry((n) => n + 1); return; }
    const player = usePlayer.getState();
    element.volume = player.muted ? 0 : Math.min(1, player.volume * 0.75);
    setSoundError(false);
    void playPreview(element);
  };
  const button = 'grid size-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 disabled:opacity-40';
  const art = track?.artwork;
  return createPortal(<div className="fixed inset-0 z-(--z-modal) grid place-items-center bg-black/75 p-4"
    onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-label="Replay story" tabIndex={-1}
      className="relative flex h-[min(720px,calc(100dvh-32px))] w-[min(440px,calc(100vw-32px))] flex-col overflow-hidden rounded-[28px] bg-neutral-900 p-5 text-white shadow-2xl outline-none">
      {art && <img src={sizedArtwork(art, 544)} alt="" className="absolute inset-0 size-full scale-110 object-cover opacity-55 blur-xl" />}
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/85" />
      <div className="relative flex gap-1" aria-label={`Page ${index + 1} of ${pages.length}`}>
        {pages.map((p, i) => <span key={p} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
          <span className="block h-full rounded-full bg-white" style={{ width: `${100 * (i < index ? 1 : i === index ? progress : 0)}%` }} />
        </span>)}
      </div>
      <div className="relative mt-4 flex items-center justify-between">
        <span className="type-callout-emphasized">{PERIOD_LABELS[summary.period]}</span>
        <div className="flex gap-2">
          <button className={button} onClick={toggleSound} disabled={inParty} aria-label={sound ? 'Mute story sound' : 'Enable story sound'}>
            {sound && !inParty ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <button className={button} onClick={onClose} aria-label="Close replay"><X size={20} /></button>
        </div>
      </div>
      <div className="relative flex flex-1 flex-col items-center justify-center text-center">
        {art && <img src={sizedArtwork(art, 300)} alt="" className="mb-7 aspect-square w-[min(240px,65%)] rounded-2xl object-cover shadow-xl" />}
        <h2 className="type-[800_34px/1.1]">{text.title}</h2>
        <p className="mt-3 type-body text-white/80">{text.detail}</p>
        {inParty && <p className="mt-3 text-xs text-white/70">Story sound is off during Listen Together.</p>}
        {soundError && sound && !inParty && <button className="mt-4 rounded-full bg-white/20 px-4 py-2 text-sm"
          onClick={resumePreview}>Retry sound</button>}
      </div>
      <div className="relative flex items-center justify-between">
        <button className={button} disabled={index === 0} onClick={() => step(-1)} aria-label="Previous story"><ChevronLeft /></button>
        <button className={button} onClick={() => {
          if (progress >= 1) { setProgress(0); setIndex(0); }
          if (paused && ready.current && audio.current && sound && !inParty) resumePreview();
          setPaused(!paused);
        }}
          aria-label={paused ? 'Resume story' : 'Pause story'}>{paused ? <Play /> : <Pause />}</button>
        <button className={button} onClick={() => index === pages.length - 1 ? onClose() : step(1)} aria-label={index === pages.length - 1 ? 'Finish story' : 'Next story'}><ChevronRight /></button>
      </div>
    </div>
  </div>, document.body);
}
