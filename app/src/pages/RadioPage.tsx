import { useQueries, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { LogoMark } from '@/components/icons/LogoMark';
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
function mixTile(item: MusicItem): Tile {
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

function StationCard({ tile }: { tile: Tile }) {
  const [loading, setLoading] = useState(false);
  async function play() {
    if (loading) return;
    setLoading(true);
    try { await start(tile); }
    catch { toast('Couldn’t start this station'); }
    finally { setLoading(false); }
  }
  return <button type="button" disabled={loading} onClick={() => void play()}
    aria-label={`Start ${tile.type === 'mix' ? tile.title : 'radio for ' + tile.title}`}
    className="group relative isolate aspect-square w-full overflow-hidden rounded-[16px] bg-quaternary text-white shadow-md focus-visible:outline-2 focus-visible:outline-key disabled:opacity-70">
    {tile.artwork && <img src={tile.artwork} alt="" loading="lazy" draggable={false}
      className="absolute inset-0 -z-10 size-full scale-125 object-cover blur-[18px]" />}
    <span className="absolute inset-0 -z-10 bg-black/35" />
    <RadioIcon size={21} className="absolute left-3 top-3 opacity-90" />
    <PlayIcon size={20} className="absolute right-3 top-3 opacity-80" />
    <span className="absolute inset-x-0 top-0 grid h-[68%] place-items-center"><LogoMark size={64} /></span>
    <span className="absolute inset-x-3 bottom-3 flex flex-col text-left">
      <span className="line-clamp-2 type-title-3-emphasized">{loading ? 'Starting…' : tile.title}</span>
      <span className="truncate type-callout text-white/75">{tile.artist}</span>
    </span>
  </button>;
}

function StationGrid({ title, tiles }: { title: string; tiles: Tile[] }) {
  if (!tiles.length) return null;
  return <section className={shelfSection} aria-label={title}>
    <ShelfTitle title={title} />
    <div className="grid grid-cols-2 gap-3 px-(--body-gutter) sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 lg:gap-5">
      {tiles.map((tile) => <StationCard key={tile.id} tile={tile} />)}
    </div>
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
  const items = [...(query.data?.grid ?? []), ...(query.data?.shelves.flatMap((s) => s.items) ?? [])];
  const seen = new Set<string>();
  const mixes: Tile[] = [], other: Tile[] = [];
  for (const item of items) {
    if (item.kind !== 'playlist' || seen.has(item.id) || isAiItemHidden(item, ai)) continue;
    seen.add(item.id);
    const target = /my supermix|discover mix|new release mix|replay mix|archive mix|liked music/i.test(item.title) ? mixes : other;
    target.push(mixTile(item));
  }
  return <>
    {query.isError && <p className="mx-(--body-gutter) mt-4 text-secondary">Your mixes couldn’t load. <button className="text-key" onClick={() => void query.refetch()}>Retry</button></p>}
    <StationGrid title="Your mixes" tiles={mixes} />
    <StationGrid title="More mixes" tiles={other} />
  </>;
}

export default function RadioPage() {
  const ai = useAiMusic();
  const { ready, missing } = useYouTubeReady();
  const signedIn = useSignedIn();
  const countries = useFeedCountries((s) => s.countries);
  const history = useRadioHistory((s) => s.stations);
  const recent = useLibrary('recent', countries.length === 0);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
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
  for (const track of countries.length ? [] : recent.data?.pages[0]?.data.tracks ?? []) {
    if (isAiHidden(track, ai)) continue;
    const artist = track.artists[0]?.name ?? track.videoId;
    if (artists.has(artist) || track.videoId.startsWith('src:') || track.videoId.startsWith('disk:')) continue;
    artists.add(artist); recentSeeds.push(songTile(track));
    if (recentSeeds.length >= 6) break;
  }
  function submit(event: FormEvent) { event.preventDefault(); setSearch(input.trim()); }
  return <>
    <PageHeader title="Radio" />
    <form onSubmit={submit} className="mx-(--body-gutter) mt-4 flex max-w-xl gap-2">
      <input type="search" value={input} onChange={(e) => { setInput(e.target.value); if (!e.target.value) setSearch(''); }}
        aria-label="Find a song for radio" placeholder={countries.length ? 'Find a song in selected charts' : 'Find a song to start a station'}
        className="min-w-0 flex-1 rounded-pill bg-quaternary px-4 py-2 text-primary outline-none focus-visible:ring-2 focus-visible:ring-key" />
      <button className="rounded-pill bg-key-bg px-4 py-2 text-white disabled:opacity-50" disabled={!ready || !input.trim()}>Find</button>
    </form>
    {!ready && <p className="mx-(--body-gutter) mt-4 text-secondary">{missing ? 'Connect the Ciel extension to start radio.' : 'Connecting to Ciel…'}</p>}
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
      <StationGrid title="Recent stations" tiles={visibleHistory.map(historyTile)} />
      {signedIn && !countries.length && <MixStations />}
      {!countries.length && <StationGrid title="From your listening history" tiles={recentSeeds} />}
      {(countries.length ? countries : [deviceCountry()]).map((country) => <ChartStations key={country} country={country} />)}
    </>}
  </>;
}
