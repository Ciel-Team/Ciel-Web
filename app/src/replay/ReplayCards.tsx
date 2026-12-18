import { useMemo, useRef, useState } from 'react';
import { partySettings } from '@/party/listenTogether';
import { replayCards, type StoryPage } from './cards';
import { ReplayFlow } from './ReplayFlow';
import { ReplayStory } from './ReplayStory';
import { useReplay } from './store';
import './replay.css';
import { listeningSince, type ReplaySummary } from './model';
import { replayPeriodLabel } from './model';
import { useReplayArtistArt } from './useReplayArtistArt';
import { sizedArtwork } from '@/lib/artwork';
import { Play } from '@/components/icons/UiIcons';

export function ReplayCards({ summary, onOpenStory }: {
  summary: ReplaySummary; onOpenStory?: (page: StoryPage) => void;
}) {
  const sessions = useReplay((s) => s.sessions);
  const since = useMemo(() => listeningSince(sessions), [sessions]);
  const holder = partySettings().nickname.trim() || 'Ciel Listener';
  const display = useReplayArtistArt(summary);
  const [story, setStory] = useState<StoryPage | null>(null);
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null);
  return <>
    <div className="replay-card-row flex snap-x snap-mandatory gap-3 overflow-x-auto py-3" aria-label="Replay highlights"
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button === 0) drag.current = { x: e.clientX, scroll: e.currentTarget.scrollLeft, moved: false };
      }}
      onPointerMove={(e) => {
        const start = drag.current;
        if (!start || e.pointerType !== 'mouse' || e.buttons !== 1) return;
        const delta = e.clientX - start.x;
        if (!start.moved && Math.abs(delta) < 6) return;
        if (!start.moved) {
          start.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.dataset.dragging = 'true';
        }
        e.currentTarget.scrollLeft = start.scroll - delta;
      }}
      onPointerUp={(e) => {
        if (drag.current?.moved) {
          const completed = drag.current;
          setTimeout(() => { if (drag.current === completed) drag.current = null; }, 0);
          delete e.currentTarget.dataset.dragging;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
        } else drag.current = null;
      }}
      onPointerCancel={(e) => { drag.current = null; delete e.currentTarget.dataset.dragging; }}
      onPointerLeave={() => { if (!drag.current?.moved) drag.current = null; }}
      onClickCapture={(e) => {
        if (drag.current?.moved) { e.preventDefault(); e.stopPropagation(); drag.current = null; }
      }}>
      {replayCards(display).map((card) => <button key={card.page} type="button"
        onClick={() => onOpenStory ? onOpenStory(card.page) : setStory(card.page)}
        aria-label={`Play ${card.label} Replay story`}
        className="replay-portrait relative isolate flex aspect-[9/16] w-[min(180px,65vw)] flex-none snap-start flex-col overflow-hidden rounded-[22px] p-4 text-left text-white shadow-[0_8px_18px_rgba(0,0,0,.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key">
        <span className="replay-portrait-glow absolute inset-0" aria-hidden="true"
          style={{ background: card.artwork ? undefined : 'linear-gradient(145deg,#a23077,#343790 65%,#131327)' }}>
          {card.artwork && <img src={sizedArtwork(card.artwork, 300)} alt="" className="size-full scale-125 object-cover opacity-60 blur-xl" />}
        </span>
        <span className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/75" aria-hidden="true" />
        <span className="relative flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[1.2px] text-white/80">Replay</span>
          <span aria-hidden="true" className="replay-card-logo h-[17px] w-[26px] flex-none" />
        </span>
        <span className="relative flex min-h-0 flex-1 items-center justify-center">
          {card.artwork ? <img src={sizedArtwork(card.artwork, 200)} alt="" draggable={false}
            className={`aspect-square w-full object-cover shadow-[0_8px_20px_#0008] ${card.page === 'artists' ? 'rounded-full' : 'rounded-lg'}`} />
            : <ReplayFlow />}
        </span>
        <span className="relative block text-[10px] font-bold uppercase tracking-[1.2px] text-white/75">{card.label}</span>
        <span className="relative mt-1 line-clamp-2 text-[23px] font-extrabold leading-[1.08] tracking-tight">{card.value}</span>
        <span className="relative mt-1 line-clamp-2 text-[11px] leading-4 text-white/70">{card.detail}</span>
        <span className="relative mt-3 flex items-center justify-between gap-1">
          <span className="truncate text-[10px] font-semibold text-white/65">{since ? `${holder} · ${since}` : replayPeriodLabel(summary.period)}</span>
          <span className="grid size-7 flex-none place-items-center rounded-full bg-white/20"><Play size={14} fill="currentColor" /></span>
        </span>
      </button>)}
    </div>
    {story && <ReplayStory summary={summary} start={story} onClose={() => setStory(null)} />}
  </>;
}
