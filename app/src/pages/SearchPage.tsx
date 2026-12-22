import { useQueries, useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { searchAddon } from '@/addons/resolve';
import { addonName, ensureAddonsLoaded, useAddons } from '@/addons/store';
import { TrackList } from '@/components/music/TrackList';
import { config } from '@/config';
import type { Track } from '@/data/music/types';
import { PrefetchLink } from '@/components/PrefetchLink';
import { Artwork } from '@/components/music/Artwork';
import { CategoryTiles } from '@/components/music/CategoryTiles';
import { hrefFor } from '@/components/music/links';
import { playTrack, toTrack } from '@/components/music/play';
import { SearchField, type SearchScope } from '@/components/music/SearchField';
import { searchSaavn } from '@/addons/jiosaavn';
import { searchYouTubeVideos } from '@/data/music/api';
import { ScrollSearchBar } from '@/components/ScrollSearchBar';
import { Shelves } from '@/components/music/ShelfView';
import { TrackMenu } from '@/components/music/TrackMenu';
import { EmptyState, LoadError, NeedsExtension } from '@/components/music/States';
import { useCategories, useSearch, useYouTubeReady } from '@/data/music/queries';
import type { MusicItem, SearchResults, Shelf } from '@/data/music/types';
import { isMusicItemCurrent, isTrackRowCurrent } from '@/components/music/nowPlayingMatch';
import { PlayingIndicator } from '@/components/music/PlayingIndicator';
import { SkeletonBlock, SkeletonLine } from '@/components/Skeleton';
import { ShelfSkeleton } from '@/skeletons/ShelfSkeleton';
import { usePlayer } from '@/state/player';

const KIND_LABEL: Record<MusicItem['kind'], string> = {
  song: 'Song',
  video: 'Video',
  album: 'Album',
  playlist: 'Playlist',
  'spotify-playlist': 'Spotify Playlist',
  artist: 'Artist',
  episode: 'Episode',
  podcast: 'Podcast',
  unknown: '',
};

/** Apple's result shelves, in its order, from results grouped by kind. */
function shelvesFor(results: SearchResults): Shelf[] {
  const shelf = (title: string, items: MusicItem[], layout: Shelf['layout']): Shelf | null =>
    items.length ? { title, strapline: null, layout, items, seeAll: null } : null;
  return [
    shelf('Artists', results.artists, 'circle'),
    shelf('Albums', results.albums, 'square'),
    shelf('Songs', results.songs, 'tracks'),
    shelf('Playlists', results.playlists, 'square'),
    shelf('Videos', results.videos, 'video'),
  ].filter((s): s is Shelf => !!s);
}

const sectionTitle = 'mx-(--body-gutter) mt-3 type-title-2-emphasized';
// Top Results: 3 columns, gap 20px; 118px cards with 90px artwork.
const topGrid =
  'mx-(--body-gutter) mt-3 mb-8 grid grid-cols-3 gap-5 max-lg:grid-cols-2 max-[607px]:grid-cols-[minmax(0,1fr)] max-[607px]:gap-1';
// The card is a relative box and the play/link layer fills it: a playable
// item's track menu is a sibling over the card's bottom-right corner, because a
// button can't be nested inside the card's own link or button.
const topCard = 'group/top relative rounded-[8px] bg-quinary hover:bg-quaternary';
const top =
  'grid min-h-[118px] w-full grid-cols-[90px_minmax(0,1fr)] items-center gap-x-3.5 px-3 py-3.5 text-left';
const topMenu =
  'absolute right-2 bottom-2 z-3 grid size-7 place-items-center rounded-full text-key opacity-0 transition-opacity duration-100 ease-in-out group-hover/top:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 hover:bg-quinary data-open:opacity-100';
const topText = 'flex min-w-0 flex-col gap-0.5';

function TopResult({ item }: { item: MusicItem }) {
  const href = hrefFor(item);
  const playable = item.kind === 'song' || item.kind === 'video';
  const current = usePlayer((s) => {
    const activeSource = s.nowPlaying ? (s.queue[s.index]?.source ?? null) : null;
    if (isMusicItemCurrent(s.nowPlaying?.videoId, activeSource, item, s.nowPlaying?.aliasVideoIds)) return true;
    return playable
      ? isTrackRowCurrent(s.nowPlaying, activeSource, {
          videoId: item.id,
          title: item.title,
          artists: item.artists,
          durationSec: item.durationSec,
        })
      : false;
  });
  const playing = usePlayer((s) => current && (s.status === 'playing' || s.status === 'buffering'));
  const body = (
    <>
      <div className="relative w-[90px]">
        <Artwork src={item.thumbnail} displayWidth={90} radius={item.kind === 'artist' ? '50%' : 'var(--radius-artwork-small)'} />
        {current && (
          <PlayingIndicator
            playing={playing}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
          />
        )}
      </div>
      <div className={playable ? `${topText} pr-9` : topText}>
        <span className="line-clamp-2 type-title-3">{item.title}</span>
        <span className="truncate type-callout text-secondary">
          {[KIND_LABEL[item.kind], item.kind === 'artist' ? null : item.artists.map((a) => a.name).join(', ')].filter(Boolean).join(' · ')}
        </span>
      </div>
    </>
  );
  return (
    <div className={topCard}>
      {href ? (
        <PrefetchLink to={href} className={top}>
          {body}
        </PrefetchLink>
      ) : (
        <button className={top} onClick={() => playTrack(item)}>
          {body}
        </button>
      )}
      {playable && <TrackMenu track={toTrack(item)} className={topMenu} />}
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <div aria-busy="true">
      <div className={sectionTitle}>
        <SkeletonLine lineHeight={22} fontSize={17} width={130} />
      </div>
      <div className={topGrid} aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`${topCard} ${top}`}>
            <SkeletonBlock width={90} height={90} radius="var(--radius-artwork-small)" />
            <div className={topText}>
              <SkeletonLine lineHeight={20} fontSize={15} width="70%" />
              <SkeletonLine lineHeight={15} fontSize={12} width="40%" />
            </div>
          </div>
        ))}
      </div>
      <ShelfSkeleton kind="circle" />
      <ShelfSkeleton kind="square" />
    </div>
  );
}

function Results({ query }: { query: string }) {
  const search = useSearch(query);
  if (search.isError) return <LoadError error={search.error} onRetry={() => void search.refetch()} />;
  if (!search.data) return <ResultsSkeleton />;
  const results = search.data;
  const shelves = shelvesFor(results);
  if (!results.top.length && !shelves.length) {
    return <EmptyState title="No Results" detail={`Try a new search for something other than “${query}”.`} />;
  }
  return (
    <>
      {results.top.length > 0 && (
        <section aria-label="Top Results">
          <h2 className={sectionTitle}>Top Results</h2>
          <div className={topGrid}>
            {results.top.map((item) => (
              <TopResult key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}
      <Shelves shelves={shelves} />
    </>
  );
}

function Landing() {
  const categories = useCategories();
  if (categories.isError) return <LoadError error={categories.error} onRetry={() => void categories.refetch()} />;
  if (!categories.data) {
    return (
      <div className="mx-(--body-gutter) mt-[46px] mb-8 grid grid-cols-4 gap-5" aria-busy="true">
        {Array.from({ length: 12 }, (_, i) => (
          <SkeletonBlock key={i} aspectRatio="16 / 9" radius="var(--radius-artwork-large)" />
        ))}
      </div>
    );
  }
  return <CategoryTiles groups={categories.data.map((g) => ({ ...g, title: g.title || 'Browse Categories' }))} />;
}

/**
 * The enabled addons' rows for [query], played as they are (the phone's Addons
 * search). Each addon's rows in its own order, addons in theirs.
 */
function AddonResults({ query }: { query: string }) {
  const sources = useAddons((s) => s.sources);
  const loaded = useAddons((s) => s.loaded);
  useEffect(() => void ensureAddonsLoaded(), []);
  const enabled = sources.filter((source) => source.enabled && source.baseUrl);
  const results = useQueries({ queries: enabled.map((source) => ({
    queryKey: ['addons', 'search', query, source.id, source.baseUrl, source.pickedQuality],
    queryFn: ({ signal }: { signal: AbortSignal }) => searchAddon(source, query, signal),
    staleTime: 5 * 60_000, retry: false,
  })) });
  if (!loaded) return <ResultsSkeleton />;
  if (!enabled.length) return <EmptyState title="No enabled addons" detail="Enable an addon in Settings to search it." />;
  const rows = results.flatMap((result) => result.data ?? []);
  const pending = results.some((result) => result.isPending);
  if (!rows.length && pending) return <ResultsSkeleton />;
  if (!rows.length) {
    const error = results.find((result) => result.isError)?.error;
    if (error) {
      const needsPhone = /authorized Ciel phone|verification|connected phone/i.test(error.message);
      return <><LoadError error={error} onRetry={() => results.forEach((result) => void result.refetch())} />
        {needsPhone && <div className="flex justify-center"><PrefetchLink to="/settings/connect" className="rounded-pill bg-key-bg px-4 py-2 type-body-emphasized text-white">Connect to Phone</PrefetchLink></div>}
      </>;
    }
    return <EmptyState title="No Results" detail={'None of your addons has anything for “' + query + '”.'} />;
  }
  const tracks: Track[] = rows.map(({ key, row, source }) => ({
    videoId: key,
    title: row.title,
    artists: row.artist ? [{ name: row.artist, id: null }] : [{ name: addonName(source), id: null }],
    album: row.album ? { name: row.album, id: null } : null,
    durationSec: row.durationSec,
    explicit: false,
    thumbnail: row.artwork,
    index: null,
    plays: [addonName(source), row.isHiRes ? 'Hi-Res' : row.audioQuality].filter(Boolean).join(' · ') || null,
  }));
  return (
    <section aria-label="Addon results" className="mt-3">
      <TrackList tracks={tracks} variant="playlist" source={{ title: `Addons: ${query}`, type: 'search' }} />
    </section>
  );
}

const scopeButton =
  'rounded-[7px] px-3 py-[3px] type-callout-emphasized text-secondary aria-pressed:bg-segmented-selected aria-pressed:text-primary aria-pressed:shadow-[0_1px_3px_rgb(0_0_0/0.12)]';

function PlatformResults({ query, scope }: { query: string; scope: 'youtube' | 'jiosaavn' }) {
  const results = useQuery({ queryKey: ['platform-search', scope, query],
    queryFn: () => scope === 'youtube' ? searchYouTubeVideos(query) : searchSaavn(query), retry: false });
  if (results.isPending) return <ResultsSkeleton />;
  if (results.isError) return <LoadError error={results.error} onRetry={() => void results.refetch()} />;
  if (!results.data.length) return <EmptyState title="No Results" detail={'Try another search for “' + query + '”.'} />;
  return <TrackList tracks={results.data} variant="playlist" source={{ title: query, type: 'search' }} />;
}

/** Available search platforms. */
function ScopePicker({ scope, onChange }: { scope: SearchScope; onChange: (scope: SearchScope) => void }) {
  const anyAddon = useAddons((s) => s.sources.some((x) => x.enabled));
  const youtube = useAddons((s) => s.youtubeEnabled);
  const saavn = useAddons((s) => s.jiosaavnEnabled);
  useEffect(() => void ensureAddonsLoaded(), []);
  if (!config.desktop) return null;
  const choices: { id: SearchScope; label: string; enabled: boolean }[] = [
    { id: 'music', label: 'YouTube Music', enabled: youtube },
    { id: 'youtube', label: 'YouTube', enabled: youtube },
    { id: 'jiosaavn', label: 'JioSaavn', enabled: saavn },
    { id: 'addons', label: 'Addons', enabled: anyAddon },
  ];
  return (
    <div className="mx-(--body-gutter) mt-1 flex">
      <div className="inline-flex gap-0.5 rounded-[9px] bg-segmented p-0.5" role="group" aria-label="Search in">
        {choices.filter((choice) => choice.enabled).map((choice) => <button key={choice.id} className={scopeButton}
          aria-pressed={scope === choice.id} onClick={() => onChange(choice.id)}>{choice.label}</button>)}
      </div>
    </div>
  );
}

/** Search (report §6): a sticky bar with the field, then categories or grouped results. */
export default function SearchPage() {
  const { missing } = useYouTubeReady();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const requested = params.get('in');
  const youtube = useAddons((s) => s.youtubeEnabled);
  const saavn = useAddons((s) => s.jiosaavnEnabled);
  const scope: SearchScope = !config.desktop ? 'music'
    : requested === 'addons' ? 'addons'
    : requested === 'youtube' && youtube ? 'youtube'
    : requested === 'jiosaavn' && saavn ? 'jiosaavn'
    : youtube ? 'music' : saavn ? 'jiosaavn' : 'addons';
  const setSearch = (q: string, nextScope = scope) =>
    setParams({ ...(q ? { q } : {}), ...(nextScope !== 'music' ? { in: nextScope } : {}) });

  return (
    <>
      <ScrollSearchBar>
        <SearchField initial={query} scope={scope} onSearch={(q) => setSearch(q)} />
      </ScrollSearchBar>
      <ScopePicker scope={scope} onChange={(next) => setSearch(query, next)} />
      {scope === 'addons' ? (
        query ? (
          <AddonResults query={query} />
        ) : (
          <EmptyState title="Search Your Addons" detail="Songs straight from your addons, in the quality they offer." />
        )
      ) : scope === 'youtube' || scope === 'jiosaavn' ? (
        query ? <PlatformResults query={query} scope={scope} /> :
          <EmptyState title={scope === 'youtube' ? 'Search YouTube' : 'Search JioSaavn'} detail="Find a track to play." />
      ) : missing ? (
        <NeedsExtension what="and search YouTube Music" />
      ) : query ? (
        <Results query={query} />
      ) : (
        <Landing />
      )}
    </>
  );
}
