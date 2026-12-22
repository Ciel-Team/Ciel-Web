import { useMemo, useRef, useState } from 'react';
import { partySettings } from '@/party/listenTogether';
import { replayCards, type StoryPage } from './cards';
import { RibbonGlow } from '@/components/RibbonGlow';
import { ReplayStory } from './ReplayStory';
import { useReplay } from './store';
import './replay.css';
import { listeningSince, type ReplaySummary } from './model';

export function ReplayCards({ summary, onOpenStory }: {
  summary: ReplaySummary; onOpenStory?: (page: StoryPage) => void;
}) {
  const sessions = useReplay((s) => s.sessions);
  const since = useMemo(() => listeningSince(sessions), [sessions]);
  const holder = partySettings().nickname.trim() || 'Ciel Listener';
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
      {replayCards(summary).map((card) => <button key={card.page} type="button"
        onClick={() => onOpenStory ? onOpenStory(card.page) : setStory(card.page)}
        className="relative isolate flex aspect-[1.586] w-[min(300px,82vw)] flex-none snap-start flex-col overflow-hidden rounded-[20px] px-[18px] py-4 text-left text-white shadow-[0_8px_16px_rgba(0,0,0,.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-key">
        <RibbonGlow className="absolute inset-0" />
        <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(rgba(0,0,0,.18),rgba(0,0,0,.30)_55%,rgba(0,0,0,.55))]" />
        <span className="relative flex items-start justify-between gap-2">
          <span className="text-[11px] font-bold uppercase leading-[13px] tracking-[1.4px] text-white/75">How you listened</span>
          <span aria-hidden="true" className="replay-card-logo h-[22px] w-[34px] flex-none" />
        </span>
        <span className="flex-1" />
        <span className="replay-emboss relative line-clamp-2 text-[27px] font-extrabold leading-[30px] tracking-tight">{card.value}</span>
        <span className="relative text-[11px] font-bold uppercase leading-4 tracking-[1.8px] text-white/65">{card.label}</span>
        <span className="flex-[.85]" />
        <span className="relative flex items-end justify-between gap-2">
          <span className="min-w-0">
            <span className="replay-emboss block truncate font-mono text-[13px] font-semibold uppercase tracking-[1.6px]">{holder}</span>
            {card.detail && <span className="block truncate text-[11px] text-white/60">{card.detail}</span>}
          </span>
          {since && <span className="flex-none text-right">
            <span className="block text-[7px] font-medium uppercase leading-2 tracking-[.8px] text-white/55">Listening since</span>
            <span className="replay-emboss block font-mono text-[12px] font-semibold tracking-[1.6px]">{since}</span>
          </span>}
        </span>
      </button>)}
    </div>
    {story && <ReplayStory summary={summary} start={story} onClose={() => setStory(null)} />}
  </>;
}
