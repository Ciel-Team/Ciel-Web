import { useQuery } from '@tanstack/react-query';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { PrefetchLink } from '@/components/PrefetchLink';
import { shelfCardSpacing, shelfHeader } from '@/components/shelf';
import { fetchBrowse } from '@/data/music/api';
import { firstBrowseArtwork } from '@/data/music/mappers';
import { browseQuery, useYouTubeReady } from '@/data/music/queries';
import type { Category, CategoryGroup } from '@/data/music/types';
import { sizedArtwork } from '@/lib/artwork';
import { uniqueCategories, useNearViewport } from './CategoryTiles';
import { browseHref } from './links';
import { ShelfArrows, useShelfScroll } from './ShelfView';
import { moodColumns } from './exploreLayout';

// Limit artwork lookups while the category list remains immediately usable.
let active = 0;
const waiting: Array<() => void> = [];
async function limitedArtwork<T>(task: () => Promise<T>): Promise<T> {
  if (active >= 4) await new Promise<void>((resolve) => waiting.push(resolve));
  else active++;
  try { return await task(); }
  finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

function tone(color: string) {
  const rgb = color.match(/\d+/g)?.slice(0, 3).map(Number) ?? [68, 68, 68];
  const base = rgb.length === 3 ? rgb : [68, 68, 68];
  const shadow = base.map((v) => v * .32);
  const light = base.map((v) => v * .68 + 255 * .32);
  const stripe = `rgb(${base.map((v) => Math.round(v * .92)).join(',')})`;
  const placeholder = `rgb(${shadow.map((v, i) => Math.round(v * .55 + light[i]! * .45)).join(',')})`;
  const matrix = shadow.map((low, i) => {
    const span = (light[i]! - low) / 255;
    return [span * .299, span * .587, span * .114, 0, low / 255].join(' ');
  }).concat('0 0 0 1 0').join(' ');
  return { stripe, placeholder, matrix };
}

function MoodCard({ category, layout }: { category: Category; layout: 'row' | 'grid' }) {
  const id = 'mood-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { ready } = useYouTubeReady();
  const { ref, near } = useNearViewport<HTMLLIElement>();
  const browse = useQuery({
    ...browseQuery(category.link),
    queryFn: () => limitedArtwork(() => fetchBrowse(category.link)),
    enabled: ready && near,
  });
  const borrowed = browse.data ? firstBrowseArtwork(browse.data) : null;
  const artwork = borrowed ? (borrowed.wide ? borrowed.thumbnail : sizedArtwork(borrowed.thumbnail, 480)) : null;
  const colors = tone(category.color);
  const grid = layout === 'grid';
  return (
    <li ref={ref} className={grid ? 'min-w-0' : 'w-[180px] flex-none snap-start'}>
      <PrefetchLink to={browseHref(category.link)}
        className={`relative isolate block overflow-hidden text-white transition-transform duration-200 hover:scale-[1.015] focus-visible:outline-2 focus-visible:outline-white ${grid ? 'aspect-[1.72] rounded-[18px]' : 'aspect-[181/105] rounded-[15px]'}`}
        style={{ background: colors.stripe }}>
        {grid ? (
          <>
            <svg width="0" height="0" aria-hidden="true" className="absolute">
              <filter id={id} colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values={colors.matrix} /></filter>
            </svg>
            <div className="absolute inset-y-0 right-0 w-[72%] overflow-hidden" style={{ background: colors.placeholder }}>
              {artwork && <img src={artwork} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
                className="size-full object-cover" style={{ filter: `url(#${id})` }} />}
            </div>
            <span className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,.24),transparent_62%)]" />
            <span className="absolute top-3 left-3.5 line-clamp-2 text-[15px] leading-5 font-bold [text-shadow:0_1px_6px_#00000059]">{category.title}</span>
          </>
        ) : (
          <>
            {artwork && <img src={artwork} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
              className="absolute inset-y-0 right-0 h-full w-[72%] object-cover grayscale mix-blend-multiply" style={{ objectPosition: '50% 0%' }} />}
            {artwork && <span className="absolute inset-0" style={{ background: colors.stripe, opacity: .25 }} />}
            <span className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_45%,rgba(0,0,0,.28))]" />
            <span className="absolute bottom-3 left-3 line-clamp-2 text-[15px] leading-5 font-semibold">{category.title}</span>
          </>
        )}
      </PrefetchLink>
    </li>
  );
}

export function ExploreMoods({ groups, withReleases }: { groups: CategoryGroup[]; withReleases: boolean }) {
  const categories = uniqueCategories(groups);
  const { ref: rowRef, edges, onScroll, page, dragProps } = useShelfScroll<HTMLUListElement>();
  const gridRef = useRef<HTMLUListElement>(null);
  const [columns, setColumns] = useState(2);
  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el || withReleases) return;
    const measure = () => setColumns(moodColumns(el.clientWidth, Number.parseFloat(getComputedStyle(el).columnGap) || 20));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [withReleases]);
  if (!categories.length) return null;
  if (withReleases) return (
    <section className="pt-9" aria-label="Moods and genres">
      <h2 className={shelfHeader}>Moods and genres</h2>
      <div className="group/shelf relative">
        <ul ref={rowRef} {...dragProps} onScroll={onScroll} className={`flex snap-x snap-mandatory overflow-x-auto px-(--body-gutter) scroll-px-(--body-gutter) pb-3 [scrollbar-width:none] ${shelfCardSpacing}`}>
          {categories.map((category) => <MoodCard key={JSON.stringify(category.link)} category={category} layout="row" />)}
        </ul>
        <ShelfArrows edges={edges} page={page} />
      </div>
    </section>
  );
  return (
    <ul ref={gridRef} aria-label="Moods and genres" className="mx-(--body-gutter) mt-3 mb-8 grid gap-2.5 lg:gap-5"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {categories.map((category) => <MoodCard key={JSON.stringify(category.link)} category={category} layout="grid" />)}
    </ul>
  );
}
