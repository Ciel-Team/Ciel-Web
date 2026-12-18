import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { PlayIcon } from '@/components/icons/Transport';
import { Artwork } from '@/components/music/Artwork';
import { ShelfScroller, ShelfTitle } from '@/components/music/ShelfView';
import { playTrack } from '@/components/music/play';
import { shelfSection } from '@/components/shelf';
import { best, normalize, sharesArtist } from '@/data/match/trackMatcher';
import { fetchSearch, searchSongs, searchVideos } from '@/data/music/api';
import { fetchCountryChart, fetchCountryCollection, type CountryChartItem, type CountryChartKind, type CountrySong } from '@/data/music/countryCharts';
import { useYouTubeReady } from '@/data/music/queries';
import { countryOptions } from '@/state/feedCountries';
import { toast } from '@/state/toast';
import { isAiChartHidden, useAiMusic } from '@/state/aiMusic';

const names = new Map(countryOptions().map(({ code, name }) => [code, name]));

function ChartCard({ song, kind = 'songs' }: { song: CountrySong; kind?: CountryChartKind }) {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  async function open() {
    if (loading) return;
    setLoading(true);
    try {
      const query = `${song.title} ${song.artist}`;
      if (kind === 'albums') {
        const results = await fetchSearch(query);
        const album = results.albums.find((item) => normalize(item.title) === normalize(song.title) &&
          sharesArtist(song.artist, item.artists.map((a) => a.name).join(', ')));
        if (!album) { toast('Couldn’t find this album on YouTube Music'); return; }
        navigate(`/album/${encodeURIComponent(album.id)}`);
        return;
      }
      const tracks = await (kind === 'music-videos' ? searchVideos(query) : searchSongs(query));
      const candidates = tracks.map((track) => ({ track, title: track.title,
        artist: track.artists.map((a) => a.name).join(', '), durationSec: track.durationSec,
        album: track.album?.name ?? null, explicit: track.explicit }));
      const match = best(candidates, { title: song.title, artist: song.artist, isVideo: kind === 'music-videos' });
      if (!match) { toast('Couldn’t find a playable match'); return; }
      playTrack(match.track, song.artwork);
    } catch { toast('Couldn’t open this item'); }
    finally { setLoading(false); }
  }
  const action = kind === 'albums' ? 'Open' : 'Play';
  return (
    <li className="flex min-w-0 flex-col">
      <button className="group/art relative rounded-artwork-md text-left" onClick={() => void open()} disabled={loading} aria-label={`${action} ${song.title} by ${song.artist}`}>
        <Artwork src={song.artwork} displayWidth={280} aspect={kind === 'music-videos' ? 16 / 9 : 1} radius="var(--radius-artwork-medium)" />
        {kind !== 'albums' && <span className="pointer-events-none absolute bottom-2.5 left-2.5 grid size-[30px] place-items-center rounded-full bg-thin-material text-white opacity-0 group-hover/art:opacity-100 group-focus-visible/art:opacity-100"><PlayIcon size={16} /></span>}
      </button>
      <button className="mt-2 truncate text-left type-callout hover:underline" onClick={() => void open()} disabled={loading}>{song.title}</button>
      <span className="truncate type-callout text-secondary">{song.artist}</span>
    </li>
  );
}

function ChartShelf({ country, kind, title, genre }: { country: string; kind: CountryChartKind; title: string; genre: string | null }) {
  const ai = useAiMusic();
  const query = useQuery({ queryKey: ['music', 'country-collection', country, kind],
    queryFn: ({ signal }) => fetchCountryCollection(country, kind, signal), staleTime: 10 * 60_000 });
  const items = (query.data ?? []).filter((item) => (!genre || item.genres.includes(genre)) && !isAiChartHidden(item.title, item.artist, ai));
  return (
    <section className={shelfSection} aria-label={title}>
      <ShelfTitle title={title} />
      {query.isPending ? <p className="mx-(--body-gutter) text-secondary">Loading chart…</p>
        : query.isError ? <div className="mx-(--body-gutter) text-secondary">Chart unavailable. <button className="text-key hover:underline" onClick={() => void query.refetch()}>Try again</button></div>
        : !items.length ? <p className="mx-(--body-gutter) text-secondary">No matching items in this chart.</p>
        : <ShelfScroller kind={kind === 'music-videos' ? 'video' : 'square'}>{items.map((song) => <ChartCard key={song.id} song={song} kind={kind} />)}</ShelfScroller>}
    </section>
  );
}

function CountryGenres({ country, selected, select }: { country: string; selected: string | null; select: (genre: string | null) => void }) {
  const query = useQuery({ queryKey: ['music', 'country-collection', country, 'songs'],
    queryFn: ({ signal }) => fetchCountryCollection(country, 'songs', signal), staleTime: 10 * 60_000 });
  const genres = new Map<string, CountryChartItem>();
  for (const item of query.data ?? []) for (const genre of item.genres) if (!genres.has(genre)) genres.set(genre, item);
  if (!genres.size) return null;
  return <section className={shelfSection} aria-label="Genres in this chart">
    <ShelfTitle title="Genres in this chart" />
    <ShelfScroller kind="square">{[...genres].map(([genre, item]) => <li key={genre}>
      <button type="button" aria-pressed={selected === genre} onClick={() => select(selected === genre ? null : genre)}
        className={`relative block w-full overflow-hidden rounded-artwork-md text-left text-white ${selected === genre ? 'ring-2 ring-key' : ''}`}>
        <Artwork src={item.artwork} displayWidth={280} aspect={1} />
        <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
        <span className="absolute bottom-3 left-3 right-3 type-title-3">{genre}</span>
      </button>
    </li>)}</ShelfScroller>
  </section>;
}

/** A single country owns every chart shown on Home and Explore. */
function SingleCountryExperience({ country, page }: { country: string; page: 'home' | 'explore' }) {
  const [genre, setGenre] = useState<string | null>(null);
  const name = names.get(country) ?? country;
  return <>
    <div className="mx-(--body-gutter) mt-3 rounded-[18px] bg-quaternary px-5 py-4">
      <p className="type-title-2-emphasized">{page === 'home' ? `Your ${name} charts` : `Explore ${name}`}</p>
      <p className="mt-1 type-callout text-secondary">Songs, albums and music videos from the {name} charts.</p>
    </div>
    {page === 'explore' && <CountryGenres key={country} country={country} selected={genre} select={setGenre} />}
    {genre && <div className="mx-(--body-gutter) mt-4 flex items-center gap-3 type-callout">
      <span>Genre · {genre}</span><button className="text-key hover:underline" onClick={() => setGenre(null)}>Clear</button>
    </div>}
    {(page === 'home' ? ['songs', 'albums', 'music-videos'] as const : ['albums', 'songs', 'music-videos'] as const).map((kind) =>
      <ChartShelf key={`${country}-${kind}`} country={country} kind={kind} genre={genre}
        title={kind === 'songs' ? 'Top Songs' : kind === 'albums' ? 'Top Albums' : 'Top Music Videos'} />)}
  </>;
}

function CountryShelf({ country }: { country: string }) {
  const ai = useAiMusic();
  const query = useQuery({ queryKey: ['music', 'country-chart', country], queryFn: ({ signal }) => fetchCountryChart(country, signal), staleTime: 10 * 60_000 });
  const title = `Top Songs · ${names.get(country) ?? country}`;
  return (
    <section className={shelfSection} aria-label={title}>
      <ShelfTitle title={title} />
      {query.isPending ? <p className="mx-(--body-gutter) text-secondary">Loading chart…</p>
        : query.isError ? <div className="mx-(--body-gutter) text-secondary">Chart unavailable. <button className="text-key hover:underline" onClick={() => void query.refetch()}>Try again</button></div>
        : !query.data.some((song) => !isAiChartHidden(song.title, song.artist, ai)) ? <p className="mx-(--body-gutter) text-secondary">No songs available for this country.</p>
        : <ShelfScroller kind="square">{query.data.filter((song) => !isAiChartHidden(song.title, song.artist, ai)).map((song) => <ChartCard key={song.id} song={song} />)}</ShelfScroller>}
    </section>
  );
}

export function CountryCharts({ countries, page }: { countries: string[]; page: 'home' | 'explore' }) {
  const { ready, missing } = useYouTubeReady();
  if (!ready) return <p className="mx-(--body-gutter) py-6 text-secondary">{missing ? 'Connect the Ciel extension to load country charts.' : 'Connecting to Ciel…'}</p>;
  if (countries.length === 1) return <SingleCountryExperience key={countries[0]} country={countries[0]!} page={page} />;
  return <>{countries.map((country) => <CountryShelf key={country} country={country} />)}</>;
}
