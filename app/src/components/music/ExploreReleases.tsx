import { PrefetchLink } from '@/components/PrefetchLink';
import { shelfCardSpacing } from '@/components/shelf';
import type { MusicItem, Shelf } from '@/data/music/types';
import { Artwork } from './Artwork';
import { hrefFor } from './links';
import { playTrack } from './play';
import { ShelfArrows, ShelfView, useShelfScroll } from './ShelfView';
import { editorialParts } from './exploreLayout';

function ReleaseCard({ item }: { item: MusicItem }) {
  const { kind, artist } = editorialParts(item.subtitle);
  const contents = <>
    <span className="block truncate text-[11px] font-semibold tracking-[.06em] text-secondary uppercase">{kind}</span>
    <span className="block truncate text-[20px] leading-[25px] font-semibold text-primary">{item.title}</span>
    <span className="mb-2 block truncate text-[20px] leading-[25px] font-semibold text-secondary">{artist}</span>
    <Artwork src={item.thumbnail} displayWidth={360} aspect={1.5} radius="10px" eager />
  </>;
  const href = hrefFor(item);
  const className = 'block w-full min-w-0 text-left';
  return href ? <PrefetchLink to={href} className={className}>{contents}</PrefetchLink> : (
    <button type="button" className={className} disabled={item.kind !== 'song' && item.kind !== 'video'}
      onClick={() => playTrack(item)}>{contents}</button>
  );
}

function ReleaseHeroes({ items }: { items: MusicItem[] }) {
  const { ref, edges, onScroll, page, dragProps } = useShelfScroll<HTMLUListElement>();
  return (
    <div className="group/shelf relative mb-2">
      <ul ref={ref} {...dragProps} onScroll={onScroll} aria-label="New releases"
        className={`flex snap-x snap-mandatory overflow-x-auto px-(--body-gutter) scroll-px-(--body-gutter) [scrollbar-width:none] ${shelfCardSpacing}`}>
        {items.map((item, index) => (
          <li key={`${item.id}-${index}`} className="w-[min(88%,360px)] flex-none snap-start">
            <ReleaseCard item={item} />
          </li>
        ))}
      </ul>
      <ShelfArrows edges={edges} page={page} />
    </div>
  );
}

/** Ciel places six editorial cards first, followed by the remaining release shelves. */
export function ExploreReleases({ shelves }: { shelves: Shelf[] }) {
  const shown = shelves.filter((shelf) => shelf.items.length);
  const first = shown[0];
  if (!first) return null;
  return (
    <>
      <ReleaseHeroes items={first.items.slice(0, 6)} />
      {first.items.length > 6 && <ShelfView shelf={{ ...first, items: first.items.slice(6) }} />}
      {shown.slice(1).map((shelf, index) => <ShelfView key={`${shelf.title}-${index}`} shelf={shelf} />)}
    </>
  );
}
