import { useQueries, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { ScrollSearchBar } from '@/components/ScrollSearchBar';
import { Search, X } from '@/components/icons/UiIcons';
import { brandIconUrl } from '@ciel/shared/brand-icons';
import { artworkAtPixels, sizedArtwork } from '@/lib/artwork';
import { useArtworkColor } from '@/lib/artworkColor';
import { RadioIcon } from '@/components/icons/MenuIcons';
import { PlayIcon } from '@/components/icons/Transport';
import { Artwork } from '@/components/music/Artwork';
import { ShelfScroller, ShelfTitle } from '@/components/music/ShelfView';
import { shelfSection } from '@/components/shelf';
import { startCountryStation } from '@/data/music/startCountryStation';
import { fetchBrowse, fetchPlaylist, searchSongs } from '@/data/music/api';
import { fetchCountryCollection, type CountryChartItem } from '@/data/music/countryCharts';
import { useLibrary, useSearch, useSignedIn, useYouTubeReady } from '@/data/music/queries';
import type { MusicItem, Track } from '@/data/music/types';
import { identityOf, useYtAuth } from '@/extension/useYtAuth';
import { deviceCountry, useFeedCountries } from '@/state/feedCountries';
import { usePlayer } from '@/state/player';
import { useRadioHistory, type RadioStation } from '@/state/radioHistory';
import { toast } from '@/state/toast';
import { isAiChartHidden, isAiHidden, isAiItemHidden, useAiMusic } from '@/state/aiMusic';
import { groupRadioMixes } from './radioMixGroups';
import { useReplay } from '@/replay/store';
import { periodStart } from '@/replay/model';

type Tile = { id: string; title: string; artist: string; artwork: string | null } & (
  | { type: 'song'; track: Track }
  | { type: 'chart'; chart: CountryChartItem; country: string }
  | { type: 'mix'; playlistId: string }
);

function songTile(track: Track): Tile {
  return { type: 'song', id: `song:${track.videoId}`, title: track.title,
    artist: track.artists.map((a) => a.name).join(', '), artwork: track.thumbnail, track };
}
function itemTrack(item: MusicItem): Track {
  return { videoId: item.id, title: item.title, artists: item.artists, album: item.album,
    durationSec: item.durationSec, explicit: item.explicit, thumbnail: item.thumbnail, index: null, plays: null };
}
function historyTile(station: RadioStation): Tile {
  if (station.type === 'song') return songTile(station.track);
  if (station.type === 'country') return { ...station, type: 'chart' };
  return { ...station };
}
function mixTile(item: MusicItem): Extract<Tile, { type: 'mix' }> {
  return { type: 'mix', id: `mix:${item.id}`, playlistId: item.id, title: item.title,
    artist: item.subtitle || 'Ciel mix', artwork: item.thumbnail };
}

async function start(tile: Tile) {
  if (tile.type === 'mix') {
    const { page } = await fetchPlaylist(tile.playlistId);
    if (!page.tracks.length) throw new Error('Empty mix');
    usePlayer.getState().playTracks(page.tracks, 0, { title: tile.title, type: 'radio', id: tile.playlistId });
    useRadioHistory.getState().record({ type: 'mix', id: tile.id, title: tile.title,
      artist: tile.artist, artwork: tile.artwork, playlistId: tile.playlistId });
    return;
  }
  if (tile.type === 'chart') {
    await startCountryStation(tile.country, tile.chart);
    return;
  }
  await usePlayer.getState().startRadio(tile.track);
}

function StationCard({ tile, recent = false }: { tile: Tile; recent?: boolean }) {
  const [loading, setLoading] = useState(false);
  async function play() {
    if (loading) return;
    setLoading(true);
    try { await start(tile); }
    catch { toast('Couldn’t start this station'); }
    finally { setLoading(false); }
  }
  const action = () => void play();
  const label = `Start radio for ${tile.title}`;
  if (recent) return <button type="button" disabled={loading} onClick={action} aria-label={label}
    className="group relative isolate aspect-square w-full overflow-hidden rounded-[16px] bg-quaternary text-white focus-visible:outline-2 focus-visible:outline-key disabled:opacity-70">
    {tile.artwork && <img src={sizedArtwork(tile.artwork, 240)} alt="" loading="lazy" draggable={false}
      className="absolute inset-0 -z-10 size-full object-cover" />}
    <span className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#0001_0%,#0005_45%,#000d_100%)]" />
    <RadioIcon size={22} className="absolute left-2.5 top-2.5" />
    <PlayIcon size={22} className="absolute right-2.5 top-2.5" />
    <span className="absolute inset-x-3 bottom-3 flex flex-col text-left">
      <span className="line-clamp-2 type-callout-emphasized">{loading ? 'Starting…' : 'Radio for ' + (tile.artist || tile.title)}</span>
      <span className="truncate type-caption text-white/75">{tile.title}</span>
    </span>
  </button>;
  return <button type="button" disabled={loading} onClick={action} aria-label={label}
    className="group relative isolate aspect-square w-full overflow-hidden rounded-[12px] bg-quaternary text-white focus-visible:outline-2 focus-visible:outline-key disabled:opacity-70">
    {tile.artwork && <img src={artworkAtPixels(tile.artwork, 60)} alt="" loading="lazy" draggable={false}
      className="absolute inset-0 -z-10 size-full scale-150 object-cover blur-[24px]" />}
    <span className="absolute inset-0 -z-10 bg-black/20" />
    <span className="absolute inset-x-0 top-0 bottom-6 grid place-items-center">
      <img src={brandIconUrl('white-transparent')} alt="" draggable={false} className="w-[42%]" />
    </span>
    <span className="absolute inset-x-2 bottom-2 truncate text-center type-callout-emphasized">{loading ? 'Starting…' : tile.title}</span>
  </button>;
}

function StationGrid({ title, tiles, recent = false }: { title: string; tiles: Tile[]; recent?: boolean }) {
  if (!tiles.length) return null;
  return <section className={shelfSection} aria-label={title}>
    <ShelfTitle title={title} />
    <div className={`grid gap-3 px-(--body-gutter) ${recent ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-3 lg:grid-cols-6'}`}>
      {tiles.map((tile) => <StationCard key={tile.id} tile={tile} recent={recent} />)}
    </div>
  </section>;
}

type MixTile = Extract<Tile, { type: 'mix' }>;
function MixCard({ tile, compact = false }: { tile: MixTile; compact?: boolean }) {
  const color = useArtworkColor(tile.artwork);
  const [loading, setLoading] = useState(false);
  async function play() {
    if (loading) return;
    setLoading(true);
    try { await start(tile); } catch { toast('Couldn’t start this mix'); } finally { setLoading(false); }
  }
  if (compact) return <button type="button" disabled={loading} onClick={() => void play()}
    className="block w-full text-left focus-visible:outline-2 focus-visible:outline-key">
    <Artwork src={tile.artwork} displayWidth={180} radius="var(--radius-artwork-medium)" />
    <span className="mt-2 block truncate type-callout-emphasized">{loading ? 'Starting…' : tile.title}</span>
    <span className="block truncate type-callout text-secondary">{tile.artist}</span>
  </button>;
  return <button type="button" disabled={loading} onClick={() => void play()}
    className="block w-full overflow-hidden rounded-[14px] bg-quaternary text-left focus-visible:outline-2 focus-visible:outline-key"
    style={{ backgroundColor: color?.background, color: color ? (color.dark ? 'white' : '#151515') : undefined }}>
    <Artwork src={tile.artwork} displayWidth={240} radius={0} />
    <span className="block px-3 py-2.5">
      <span className="block truncate type-title-3-emphasized">{loading ? 'Starting…' : tile.title}</span>
      <span className="line-clamp-2 min-h-[2.5em] type-callout opacity-75">{tile.artist}</span>
    </span>
  </button>;
}

function MixShelf({ title, tiles, compact = false }: { title: string; tiles: MixTile[]; compact?: boolean }) {
  if (!tiles.length) return null;
  return <section className={shelfSection} aria-label={title}>
    <ShelfTitle title={title} />
    <ShelfScroller kind={compact ? "square" : "editorial"} className={compact ? "" : "[--xs-width:240px] lg:auto-cols-[240px]!"}>
      {tiles.map(tile => <li key={tile.id}><MixCard tile={tile} compact={compact} /></li>)}
    </ShelfScroller>
  </section>;
}

function ChartStations({ country }: { country: string }) {
  const query = useQuery({ queryKey: ['music', 'country-collection', country, 'songs'],
    queryFn: ({ signal }) => fetchCountryCollection(country, 'songs', signal), staleTime: 10 * 60_000 });
  const artists = new Set<string>();
  const tiles: Tile[] = [];
  for (const chart of query.data ?? []) {
    if (artists.has(chart.artist)) continue;
    artists.add(chart.artist);
    tiles.push({ type: 'chart', id: `chart:${country}:${chart.id}`, title: chart.title,
      artist: chart.artist, artwork: chart.artwork, chart, country });
    if (tiles.length >= 6) break;
  }
  const name = new Intl.DisplayNames(undefined, { type: 'region' }).of(country) ?? country;
  return <>
    {query.isError && <p className="mx-(--body-gutter) mt-4 text-secondary">{name} stations unavailable. <button className="text-key" onClick={() => void query.refetch()}>Retry</button></p>}
    <StationGrid title={`Stations · ${name}`} tiles={tiles} />
  </>;
}

function MixStations() {
  const ai = useAiMusic();
  const auth = useYtAuth();
  const identity = auth.state === 'ready' ? identityOf(auth.auth) : 'anonymous';
  const query = useQuery({ queryKey: ['music', 'radio-mixes', identity],
    queryFn: () => fetchBrowse({ browseId: 'FEmusic_mixed_for_you', params: null }),
    staleTime: 10 * 60_000 });
  const items = [...(query.data?.grid ?? []), ...(query.data?.shelves.flatMap(s => s.items) ?? [])]
    .filter(item => !isAiItemHidden(item, ai));
  const groups = groupRadioMixes(items);
  return <>
    {query.isPending && <div className="grid grid-cols-3 gap-3 px-(--body-gutter) pt-9 lg:grid-cols-6" aria-label="Loading stations" role="status">
      {Array.from({ length: 6 }, (_, i) => <div key={i} className="aspect-square animate-pulse rounded-[12px] bg-quaternary motion-reduce:animate-none" />)}
    </div>}
    {query.isError && <p className="mx-(--body-gutter) mt-4 text-secondary">Your mixes couldn’t load. <button className="text-key" onClick={() => void query.refetch()}>Retry</button></p>}
    <StationGrid title="Stations" tiles={groups.stations.map(mixTile)} />
    <MixShelf title="Made for you" tiles={groups.yours.map(mixTile)} />
    {groups.moods.map(group => <MixShelf key={group.title} title={group.title} tiles={group.items.map(mixTile)} compact />)}
  </>;
}

export default function RadioPage() {
  const ai = useAiMusic();
  const { ready, missing } = useYouTubeReady();
  const signedIn = useSignedIn();
  const countries = useFeedCountries((s) => s.countries);
  const history = useRadioHistory((s) => s.stations);
  const sessions = useReplay((s) => s.sessions);
  const recent = useLibrary('recent', countries.length === 0);
  const searchInput = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setSearch(input.trim()), 300);
    return () => clearTimeout(timer);
  }, [input, ready]);
  const results = useSearch(countries.length ? '' : search);
  const countryResults = useQueries({ queries: countries.map((country) => ({
    queryKey: ['music', 'country-collection', country, 'songs'],
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchCountryCollection(country, 'songs', signal),
    staleTime: 10 * 60_000, enabled: Boolean(search),
  })) });
  const chartResults: Tile[] = countries.flatMap((country, i) =>
    (countryResults[i]?.data ?? []).filter((chart) =>
      !isAiChartHidden(chart.title, chart.artist, ai) &&
      (chart.title + ' ' + chart.artist).toLocaleLowerCase().includes(search.toLocaleLowerCase()))
      .map((chart) => ({ type: 'chart' as const, id: 'chart:' + country + ':' + chart.id,
        title: chart.title, artist: chart.artist, artwork: chart.artwork, chart, country })));
  const visibleHistory = countries.length
    ? history.filter((station) => station.type === 'country' && countries.includes(station.country))
    : history;
  const artists = new Set<string>();
  const recentSeeds: Tile[] = [];
  const monthStart = periodStart('month', Date.now());
  const localTracks: Track[] = [...sessions].filter(session => session.startedAt >= monthStart && session.listenedMs > 0)
    .sort((a, b) => b.startedAt - a.startedAt).map(session => ({
      videoId: session.videoId, title: session.title, artists: session.artist ? [{ name: session.artist, id: session.artistId ?? null }] : [],
      album: session.album ? { name: session.album, id: session.albumId } : null, thumbnail: session.artwork,
      durationSec: session.durationSec, explicit: false, index: null, plays: null,
    }));
  const libraryTracks = recent.data?.pages[0]?.data.tracks ?? [];
  for (const track of countries.length ? [] : [...localTracks, ...libraryTracks]) {
    if (isAiHidden(track, ai) || !/^[\w-]{11}$/.test(track.videoId)) continue;
    const artist = (track.artists[0]?.name ?? track.videoId).toLocaleLowerCase();
    if (artists.has(artist)) continue;
    artists.add(artist); recentSeeds.push(songTile(track));
    if (recentSeeds.length >= 6) break;
  }
  function submit(event: FormEvent) { event.preventDefault(); if (ready) setSearch(input.trim()); }
  return <>
    <PageHeader title="Radio" />
    <ScrollSearchBar variant="radio">
      <form role="search" onSubmit={submit} className="ciel-radio-search relative flex items-center">
        <Search size={17} strokeWidth={2} className="pointer-events-none absolute left-3 text-secondary" aria-hidden="true" />
        <input ref={searchInput} type="search" value={input} onKeyDown={(e) => { if (e.key === 'Escape') { setInput(''); setSearch(''); } }} onChange={(e) => { setInput(e.target.value); if (!e.target.value) setSearch(''); }}
          aria-label="Find a song for radio" placeholder={countries.length ? 'Find a song in selected charts' : 'Find a song to start a station'}
          className="h-[38px] w-full min-w-0 border border-transparent pr-9 pl-9 type-body text-primary placeholder:text-secondary" />
        {input && <button type="button" aria-label="Clear radio search" className="ciel-radio-search-clear absolute right-2 grid size-6 place-items-center rounded-full text-secondary hover:text-primary"
          onClick={() => { setInput(''); setSearch(''); searchInput.current?.focus(); }}><X size={13} strokeWidth={2.5} /></button>}
      </form>
    </ScrollSearchBar>
    {!ready && <p className="mx-(--body-gutter) mt-4 text-secondary">{missing ? 'Connect the Ciel extension to start radio.' : 'Connecting to Ciel…'}</p>}
    <StationGrid title="Recent stations" recent tiles={visibleHistory.map(historyTile)} />
    {!countries.length && <StationGrid title="From your listening history" recent tiles={recentSeeds.filter(seed =>
      !visibleHistory.some(station => station.id === seed.id))} />}
    {ready && <>
      {search && <section className={shelfSection}>
        <ShelfTitle title={`Results for “${search}”`} />
        {countries.length ? (countryResults.some((q) => q.isPending) ? <p className="mx-(--body-gutter) text-secondary">Searching charts…</p>
          : chartResults.length ? <ShelfScroller kind="square">{chartResults.map((tile) => <li key={tile.id}><StationCard tile={tile} /></li>)}</ShelfScroller>
          : <p className="mx-(--body-gutter) text-secondary">No matching songs in the selected charts.</p>)
          : results.isFetching ? <p className="mx-(--body-gutter) text-secondary">Searching…</p>
          : results.isError ? <p className="mx-(--body-gutter) text-secondary">Search failed. <button onClick={() => void results.refetch()} className="text-key">Retry</button></p>
          : !results.data?.songs.length ? <p className="mx-(--body-gutter) text-secondary">No songs found.</p>
          : <ShelfScroller kind="square">{results.data.songs.map((item) => <li key={item.id}><StationCard tile={songTile(itemTrack(item))} /></li>)}</ShelfScroller>}
      </section>}
      {signedIn && !countries.length && <MixStations />}
      {(countries.length ? countries : [deviceCountry()]).map((country) => <ChartStations key={country} country={country} />)}
    </>}
  </>;
}
