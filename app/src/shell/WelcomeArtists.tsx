import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, Search } from '@/components/icons/UiIcons';
import { followArtists } from '@/components/music/FollowButton';
import { fetchSearch } from '@/data/music/api';
import { similarArtists, useArtistPool, wantArtists } from '@/data/music/artistPool';
import { useSignedIn } from '@/data/music/queries';
import type { MusicItem } from '@/data/music/types';
import { sizedArtwork } from '@/lib/artwork';
import { feedRegions, useFeedCountries } from '@/state/feedCountries';
import { useOwnLibrary } from '@/state/ownLibrary';

const MIN_PICKS = 3;
const MAX_PICKS = 12;
export const START_ARTISTS = 30;
const MORE_PER_PICK = 3;
const RELATED_PER_PICK = 6;
const SEARCH_WAIT_MS = 300;

/** Starts finding the welcome's artists in your country, so they are ready when the picker opens. */
export function useWelcomeArtistsEarly() {
  const country = useFeedCountries((s) => feedRegions(s.countries)[0] ?? 'US');
  useEffect(() => wantArtists(START_ARTISTS, country), [country]);
}

/**
 * The phone's cold start: a few artists you love start your Home. Picks are followed (on YouTube Music when
 * signed in, else in your library here) and keep shaping Top picks alongside what you play.
 */
export function WelcomeArtists({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const signedIn = useSignedIn();
  const country = useFeedCountries((s) => feedRegions(s.countries)[0] ?? 'US');
  const pool = useArtistPool((s) => s.artists);
  const finished = useArtistPool((s) => s.finished);
  const [picked, setPicked] = useState<MusicItem[]>([]);
  // Artists similar to each pick, newest pick first, the way Spotify grows the grid.
  const [related, setRelated] = useState<{ id: string; artists: MusicItem[] }[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MusicItem[] | null>(null);
  const typed = query.trim();
  const browsing = typed.length < 2;

  useEffect(() => wantArtists(START_ARTISTS + picked.length * MORE_PER_PICK, country), [picked.length, country]);
  useEffect(() => {
    setResults(null);
    if (browsing) return;
    let live = true;
    const timer = window.setTimeout(() => {
      void fetchSearch(typed).then((found) => live && setResults(found.artists.filter((item) => item.kind === 'artist')),
        () => live && setResults([]));
    }, SEARCH_WAIT_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [typed, browsing]);

  const pickedIds = useMemo(() => new Set(picked.map((artist) => artist.id)), [picked]);
  const toggle = (artist: MusicItem) => {
    if (pickedIds.has(artist.id)) {
      setPicked((list) => list.filter((a) => a.id !== artist.id));
      setRelated((list) => list.filter((entry) => entry.id !== artist.id));
      return;
    }
    if (picked.length >= MAX_PICKS) return;
    setPicked((list) => [...list, artist]);
    void similarArtists(artist.id, RELATED_PER_PICK).then((artists) => {
      if (artists.length) setRelated((list) => [{ id: artist.id, artists }, ...list.filter((entry) => entry.id !== artist.id)]);
    }, () => {});
  };
  // Picked artists stay first so they can be removed after the search changes; no search shows the charts.
  const candidates = (browsing ? [...related.flatMap((entry) => entry.artists), ...pool] : results ?? [])
    .filter((artist, i, all) => !pickedIds.has(artist.id) && all.findIndex((a) => a.id === artist.id) === i);
  const shown = [...picked, ...candidates];
  const loading = !candidates.length && (browsing ? !finished : results === null);
  const done = (keep: boolean) => {
    if (keep) {
      useOwnLibrary.getState().setPicks(picked.map((artist) => ({ name: artist.title, id: artist.id })));
      followArtists(picked, true, signedIn);
    }
    onDone();
  };

  return (
    <section className="ciel-welcome-content ciel-artists" aria-labelledby="artists-title">
      <button type="button" className="ciel-artists-back" aria-label="Back" onClick={onBack}><ChevronLeft size={20} /></button>
      <h1 id="artists-title">Pick a few artists you love</h1>
      <p>Choose {MIN_PICKS} to {MAX_PICKS} and your home starts from them. {picked.length} of {MAX_PICKS} chosen.</p>
      <label className="ciel-artists-search">
        <Search size={18} aria-hidden="true" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search artists" aria-label="Search artists" />
      </label>
      <ul className="ciel-artists-grid" aria-label="Artists">
        {shown.map((artist) => {
          const on = pickedIds.has(artist.id);
          return (
            <li key={artist.id}>
              <button type="button" className="ciel-artist" aria-pressed={on} onClick={() => toggle(artist)}
                disabled={!on && picked.length >= MAX_PICKS}>
                <span className="ciel-artist-photo">
                  {artist.thumbnail && <img src={sizedArtwork(artist.thumbnail, 240)} alt="" draggable={false} loading="lazy" />}
                  {on && <span className="ciel-artist-check"><Check size={22} strokeWidth={3} /></span>}
                </span>
                <span className="ciel-artist-name">{artist.title}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {loading && <div className="ciel-artists-status" role="status">Finding artists…</div>}
      {!loading && !shown.length && <div className="ciel-artists-status" role="status">
        {browsing ? 'Ciel can’t reach YouTube Music right now. You can pick artists later.' : 'No artists by that name.'}
      </div>}
      <button className="ciel-enter" type="button" disabled={picked.length < MIN_PICKS} onClick={() => done(true)}>Start listening</button>
      <button className="ciel-later" type="button" onClick={() => done(false)}>Not now</button>
    </section>
  );
}
