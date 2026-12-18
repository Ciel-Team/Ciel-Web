import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Pause, Play, Share2, Volume2, VolumeX, X } from '@/components/icons/UiIcons';
import { containTabFocus } from '@/components/focus';
import { useParty } from '@/party/listenTogether';
import { usePlayer } from '@/state/player';
import type { YouTubeEngine } from '@/playback/youtube/engine';
import { storyClipStart, storyPages, storyTrack, type StoryPage } from './cards';
import { replayPeriodLabel, type ReplaySummary } from './model';
import { ReplayBackdrop } from './ReplayBackdrop';
import { ReplayStoryContent, STORY_HUES, storyArtwork } from './ReplayStoryContent';
import { ReplayShareSheet } from './ReplayShareSheet';
import { useReplayArtistArt } from './useReplayArtistArt';
import './replay.css';

const PAGE_MS = 14_000;
const SOUND_KEY = 'ciel:replay-sound';

function soundPreference(): boolean {
  try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; }
}

export function ReplayStory({ summary, start, onClose }: {
  summary: ReplaySummary; start: StoryPage; onClose: () => void;
}) {
  const pages = storyPages(summary);
  const displaySummary = useReplayArtistArt(summary);
  const [index, setIndex] = useState(Math.max(0, pages.indexOf(start)));
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [sharing, setSharing] = useState(false);
  const sharingRef = useRef(false);
  sharingRef.current = sharing;
  const pointer = useRef<{ x: number; y: number; at: number } | null>(null);
  const [sound, setSound] = useState(soundPreference);
  const [soundError, setSoundError] = useState(false);
  const [soundPending, setSoundPending] = useState(false);
  const [retry, setRetry] = useState(0);
  const inParty = useParty((s) => !!s.code);
  const dialog = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const preview = useRef<YouTubeEngine | null>(null);
  const ready = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused || held || sharing;
  const original = useRef<string | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const page = pages[index] ?? 'intro';
  const track = storyTrack(summary, page);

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
  const playPreview = useCallback(async (engine: YouTubeEngine) => {
    const player = usePlayer.getState();
    if (useParty.getState().code) return false;
    if (player.status === 'playing' || player.status === 'buffering') {
      original.current ??= player.nowPlaying?.videoId ?? null;
      player.togglePlay();
    }
    try { await engine.playControl(); return true; }
    catch { setSoundError(true); restore(); return false; }
  }, [restore]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (sharingRef.current) return;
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
    if (paused || held || sharing || soundPending) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now(), delta = now - last;
      last = now;
      setProgress((p) => Math.min(1, p + delta / PAGE_MS));
    }, 100);
    return () => clearInterval(timer);
  }, [paused, held, sharing, soundPending, index]);
  useEffect(() => {
    if (progress < 1) return;
    if (index < pages.length - 1) step(1); else closeRef.current();
  }, [progress, index, pages.length, step]);

  useEffect(() => {
    if (!sound || inParty || !track) { setSoundPending(false); restore(); return; }
    let active = true;
    let engine: YouTubeEngine | null = null;
    let fade: ReturnType<typeof setInterval> | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const element = new Audio();
    element.crossOrigin = 'anonymous';
    element.preload = 'auto';
    element.volume = 0;
    audio.current = element;
    setSoundError(false);
    setSoundPending(true);
    const start = async () => {
      try {
        const { YouTubeEngine } = await import('@/playback/youtube/engine');
        if (!active) return;
        engine = new YouTubeEngine(element);
        preview.current = engine;
        engine.onFatal = () => {
          if (!active) return;
          ready.current = false;
          element.pause();
          clearInterval(fade);
          setSoundPending(false);
          setSoundError(true);
          void engine?.dispose().catch(() => {});
          restore();
        };
        const startSec = storyClipStart(track.durationSec, page);
        await Promise.race([
          engine.load(track.videoId, { startSec, autoplay: false, prefetch: true,
            meta: { title: track.title, artist: track.artist, album: track.album,
              durationSec: track.durationSec || null, artworkUrl: track.artwork } }),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => reject(new Error('Replay audio timed out')), 25_000);
          }),
        ]);
        clearTimeout(timeout);
        if (!active) return;
        ready.current = true;
        const player = usePlayer.getState();
        if (pausedRef.current) { setSoundPending(false); return; }
        const playing = await playPreview(engine);
        if (!active) { element.pause(); return; }
        setSoundPending(false);
        if (!playing) return;
        if (pausedRef.current) { element.pause(); return; }
        const target = player.muted ? 0 : Math.min(1, player.volume * 0.75);
        let level = 0;
        fade = setInterval(() => {
          level = Math.min(target, level + target / 10);
          element.volume = level;
          if (level >= target) clearInterval(fade);
        }, 40);
      } catch {
        clearTimeout(timeout);
        if (active) {
          setSoundPending(false);
          setSoundError(true);
          void engine?.dispose().catch(() => {});
          restore();
        }
      }
    };
    void start();
    return () => {
      active = false;
      ready.current = false;
      clearInterval(fade);
      clearTimeout(timeout);
      element.pause();
      if (audio.current === element) audio.current = null;
      if (preview.current === engine) preview.current = null;
      void engine?.dispose().catch(() => {});
    };
  }, [track?.videoId, track?.durationSec, page, sound, inParty, retry, restore, playPreview]);

  useEffect(() => {
    const element = audio.current;
    if (paused || held || sharing) element?.pause();
    else if (element && preview.current && ready.current && sound && !inParty && element.paused) {
      const player = usePlayer.getState();
      element.volume = player.muted ? 0 : Math.min(1, player.volume * 0.75);
      void playPreview(preview.current);
    }
  }, [paused, held, sharing, sound, inParty, playPreview]);

  const toggleSound = () => {
    setSound((on) => {
      try { localStorage.setItem(SOUND_KEY, on ? 'off' : 'on'); } catch { /* Storage may be disabled. */ }
      return !on;
    });
  };
  const resumePreview = () => {
    const element = audio.current;
    if (!ready.current || !element || !preview.current) { setRetry((n) => n + 1); return; }
    const player = usePlayer.getState();
    element.volume = player.muted ? 0 : Math.min(1, player.volume * 0.75);
    setSoundError(false);
    void playPreview(preview.current);
  };
  const button = 'grid size-[30px] place-items-center rounded-full bg-white/15 text-white hover:bg-white/25';
  const move = (forward: boolean) => {
    if (forward && index === pages.length - 1) onClose();
    else step(forward ? 1 : -1);
  };
  return createPortal(<><div className="replay-story-overlay fixed inset-0 z-(--z-modal) grid place-items-center bg-black"
    onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-label="Replay story" tabIndex={-1}
      className="replay-story-frame relative flex size-full flex-col overflow-hidden bg-[#17171a] px-5 pb-[18px] text-white outline-none"
      onPointerDown={(e) => {
        if ((e.target as Element).closest('button')) return;
        if (e.pointerType === 'mouse' && window.matchMedia('(min-width: 768px)').matches) return;
        pointer.current = { x: e.clientX, y: e.clientY, at: performance.now() };
        e.currentTarget.setPointerCapture(e.pointerId);
        setHeld(true);
      }}
      onPointerUp={(e) => {
        const down = pointer.current;
        if (!down) return;
        pointer.current = null;
        setHeld(false);
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) move(dx < 0);
        else if (performance.now() - down.at < 300 && Math.hypot(dx, dy) < 15) {
          const bounds = e.currentTarget.getBoundingClientRect();
          move(e.clientX - bounds.left >= bounds.width * .32);
        }
      }}
      onPointerCancel={() => { pointer.current = null; setHeld(false); }}>
      <ReplayBackdrop artwork={storyArtwork(displaySummary, page)} hue={STORY_HUES[page]} />
      <div className="relative flex justify-end gap-1 pt-[10px]">
        <button className={button} onClick={toggleSound} disabled={inParty} aria-label={sound ? 'Mute story sound' : 'Enable story sound'}>
          {sound && !inParty ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
        <button className={button} onClick={() => setPaused(!paused)} aria-label={paused ? 'Resume story' : 'Pause story'}>
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <button className={button} onClick={onClose} aria-label="Close replay"><X size={20} /></button>
      </div>
      <div className="relative mt-[6px] flex gap-1" aria-label={`Page ${index + 1} of ${pages.length}`}>
        {pages.map((p, i) => <span key={p} className="h-[2.5px] flex-1 overflow-hidden rounded-full bg-white/28">
          <span className="block h-full rounded-full bg-white" style={{ width: `${100 * (i < index ? 1 : i === index ? progress : 0)}%` }} />
        </span>)}
      </div>
      <div className="relative mt-[14px] flex items-center gap-2 font-bold">
        <span className="flex-1">Replay · {replayPeriodLabel(summary.period)}</span>
        <span aria-hidden="true" className="replay-card-logo h-[17px] w-[26px]" /> Ciel
      </div>
      <div key={page} className="replay-story-body relative mt-5 flex min-h-0 flex-1 flex-col">
        <ReplayStoryContent summary={displaySummary} page={page} />
      </div>
      <div className="relative flex items-center justify-end gap-2">
        <div className="replay-wide-controls mr-auto items-center gap-2">
          <button type="button" className={button} disabled={index === 0} aria-label="Previous Replay page" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
          <span className="text-sm text-white/70">{index + 1} / {pages.length}</span>
          <button type="button" className={button} aria-label={index === pages.length - 1 ? 'Finish Replay' : 'Next Replay page'} onClick={() => move(true)}><ChevronRight size={18} /></button>
        </div>
        {soundPending && <span role="status" className="text-xs text-white/80">Loading music…</span>}
        {soundError && sound && !inParty && <button className="rounded-pill bg-black/35 px-3 py-2 text-xs text-white" onClick={resumePreview}>Retry sound</button>}
        <button className="grid size-11 place-items-center rounded-full bg-white/20 hover:bg-white/30" aria-label="Share Replay"
          onClick={() => setSharing(true)}><Share2 size={20} /></button>
      </div>
    </div>
  </div>{sharing && <ReplayShareSheet summary={summary} page={page}
    wide={window.matchMedia?.('(min-width: 768px)').matches ?? false}
    onClose={() => setSharing(false)} />}</>, document.body);
}
