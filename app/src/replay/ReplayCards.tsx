import { Link } from 'react-router';
import { AudioLines } from '@/components/icons/UiIcons';
import { sizedArtwork } from '@/lib/artwork';
import { replayCards } from './cards';
import type { ReplaySummary } from './model';

export function ReplayCards({ summary }: { summary: ReplaySummary }) {
  return <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3" aria-label="Replay highlights">
    {replayCards(summary).map((card) => <Link key={card.page}
      to={`/replay?period=${summary.period}&story=${card.page}`}
      className="group relative flex min-h-40 w-[min(300px,80vw)] flex-none snap-start flex-col justify-end overflow-hidden rounded-2xl bg-neutral-900 p-5 text-white shadow-sm focus-visible:outline-2 focus-visible:outline-key">
      {card.artwork ? <img src={sizedArtwork(card.artwork, 300)} alt="" loading="lazy"
        className="absolute inset-0 size-full object-cover opacity-45 transition-transform duration-300 group-hover:scale-105" /> :
        <AudioLines className="absolute right-5 top-5 opacity-40" size={32} />}
      <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/15" />
      <span className="relative text-xs font-semibold uppercase tracking-wider text-white/75">{card.label}</span>
      <span className="relative mt-1 truncate type-title-2-emphasized">{card.value}</span>
      <span className="relative mt-1 truncate type-callout text-white/75">{card.detail}</span>
    </Link>)}
  </div>;
}
