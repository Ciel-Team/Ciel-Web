import { useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import { createRoot } from 'react-dom/client';
import type { MiniPlayerAction, MiniPlayerState } from './desktop';
import './miniPlayer.css';

interface MiniPlayerBridge {
  send(action: MiniPlayerAction): void;
  onState(callback: (state: MiniPlayerState) => void): () => void;
}

const bridge = (window as Window & { cielMiniPlayer?: MiniPlayerBridge }).cielMiniPlayer;
const initial: MiniPlayerState = {
  title: '', artist: '', artworkUrl: null, playing: false, hasNext: false,
  position: 0, duration: 0, volume: 1,
};

function time(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function MiniPlayer() {
  const [state, setState] = useState(initial);
  const [seekDraft, setSeekDraft] = useState<number | null>(null);
  const [failedArtwork, setFailedArtwork] = useState<string | null>(null);
  const seekRef = useRef<number | null>(null);
  const previousVolume = useRef(1);
  useEffect(() => bridge?.onState(setState), []);
  const send = (action: MiniPlayerAction) => bridge?.send(action);
  const commitSeek = () => {
    if (seekRef.current !== null) send({ type: 'seek', value: seekRef.current });
    seekRef.current = null;
    setSeekDraft(null);
  };
  const artwork = state.artworkUrl && state.artworkUrl !== failedArtwork ? state.artworkUrl : null;
  const position = seekDraft ?? state.position;
  const progress = state.duration > 0 ? Math.min(100, position / state.duration * 100) : 0;

  return (
    <main className="mini">
      {artwork && <img className="mini-backdrop" src={artwork} alt="" draggable={false} />}
      <div className="mini-shade" />
      <div className="mini-content">
        <div className="mini-cover">
          <img
            src={artwork ?? '/brand/waves-black-on-white-rounded.svg'}
            alt={artwork ? 'Album artwork' : 'Ciel'}
            draggable={false}
            onError={() => { if (artwork) setFailedArtwork(artwork); }}
          />
        </div>
        <div className="mini-controls">
          <header className="mini-header">
            <div className="mini-track">
              <div className="mini-title" title={state.title}>{state.title || 'Nothing playing'}</div>
              <div className="mini-artist" title={state.artist}>{state.artist || 'Ciel'}</div>
            </div>
            <div className="mini-window-actions">
              <button title="Open Ciel" aria-label="Open Ciel" onClick={() => send({ type: 'openMain' })}><Maximize2 size={13} /></button>
              <button title="Close mini player" aria-label="Close mini player" onClick={() => send({ type: 'close' })}><X size={14} /></button>
            </div>
          </header>
          <div className="mini-progress">
            <input
              aria-label="Playback position" type="range" min={0} max={state.duration || 1} step={0.1}
              value={position} disabled={!state.duration} style={{ '--fill': `${progress}%` } as React.CSSProperties}
              onChange={(event) => { const value = Number(event.target.value); seekRef.current = value; setSeekDraft(value); }}
              onPointerUp={commitSeek} onPointerCancel={commitSeek} onKeyUp={commitSeek} onBlur={commitSeek}
            />
            <div className="mini-times"><span>{time(position)}</span><span>{state.duration ? `−${time(state.duration - position)}` : '0:00'}</span></div>
          </div>
          <div className="mini-transport">
            <button aria-label="Previous track" title="Previous" disabled={!state.title} onClick={() => send({ type: 'previous' })}><SkipBack size={20} fill="currentColor" /></button>
            <button className="mini-play" aria-label={state.playing ? 'Pause' : 'Play'} title={state.playing ? 'Pause' : 'Play'} disabled={!state.title} onClick={() => send({ type: 'togglePlay' })}>
              {state.playing ? <Pause size={23} fill="currentColor" /> : <Play size={23} fill="currentColor" />}
            </button>
            <button aria-label="Next track" title="Next" disabled={!state.hasNext} onClick={() => send({ type: 'next' })}><SkipForward size={20} fill="currentColor" /></button>
          </div>
          <div className="mini-volume">
            <button aria-label={state.volume ? 'Mute' : 'Unmute'} title={state.volume ? 'Mute' : 'Unmute'} onClick={() => {
              if (state.volume) previousVolume.current = state.volume;
              send({ type: 'volume', value: state.volume ? 0 : previousVolume.current || 1 });
            }}>{state.volume ? <Volume2 size={15} /> : <VolumeX size={15} />}</button>
            <input aria-label="Volume" type="range" min={0} max={1} step={0.01} value={state.volume}
              style={{ '--fill': `${state.volume * 100}%` } as React.CSSProperties}
              onChange={(event) => send({ type: 'volume', value: Number(event.target.value) })} />
          </div>
        </div>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<MiniPlayer />);
