import { useEffect, useRef } from 'react';
import type { MiniPlayerPanel, MiniPlayerPanelData } from './desktop';

export function activeMiniLyric(lines: { timeMs: number }[], position: number, offsetMs: number): number {
  const at = Math.max(0, position * 1000 - offsetMs);
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]!.timeMs <= at && (active < 0 || lines[i]!.timeMs >= lines[active]!.timeMs)) active = i;
  }
  return active;
}

export function MiniPlayerPanelView({ panel, data, position, onJump, onSeek }: {
  panel: Exclude<MiniPlayerPanel, null>;
  data: MiniPlayerPanelData | null;
  position: number;
  onJump: (index: number) => void;
  onSeek: (seconds: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const lyrics = data?.kind === 'lyrics' ? data : null;
  const queue = data?.kind === 'queue' ? data.items : [];
  const active = lyrics?.synced ? activeMiniLyric(lyrics.lines, position, lyrics.offsetMs) : -1;
  const currentQueue = queue.find((item) => item.current)?.index;
  useEffect(() => {
    const container = scroller.current;
    const item = container?.querySelector<HTMLElement>('[data-active="true"]');
    if (container && item && typeof container.scrollTo === 'function') {
      container.scrollTo({ top: item.offsetTop - (container.clientHeight - item.offsetHeight) / 2,
        behavior: 'smooth' });
    }
  }, [panel, active, currentQueue]);

  return (
    <section className="mini-panel" aria-label={panel === 'queue' ? 'Queue' : 'Lyrics'}>
      <h2>{panel === 'queue' ? 'Up next' : 'Lyrics'}</h2>
      <div className="mini-panel-scroll" ref={scroller}>
        {panel === 'queue' ? (
          queue.length ? queue.map((item) => (
            <button className="mini-queue-item" key={item.index} data-active={item.current}
              onClick={() => onJump(item.index)} aria-label={`Play ${item.title}`}>
              <span className="mini-queue-number">{item.current ? '▶' : item.index + 1}</span>
              <span className="mini-queue-text"><strong>{item.title}</strong><small>{item.artist}</small></span>
            </button>
          )) : <p className="mini-panel-empty">{data?.kind === 'queue' ? 'Your queue is empty' : 'Loading queue…'}</p>
        ) : !lyrics || lyrics.status === 'loading' ? <p className="mini-panel-empty">Loading lyrics…</p>
          : lyrics.status === 'empty' ? <p className="mini-panel-empty">No lyrics found for this song</p>
          : lyrics.lines.map((line, i) => line.text ? (
            lyrics.synced ? <button className="mini-lyric-line" key={i} data-active={i === active}
              onClick={() => onSeek(Math.max(0, (line.timeMs + lyrics.offsetMs) / 1000))}>{line.text}</button>
              : <p className="mini-lyric-line" key={i}>{line.text}</p>
          ) : null)}
      </div>
    </section>
  );
}
