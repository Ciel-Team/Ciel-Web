import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { PrefetchLink } from '@/components/PrefetchLink';
import { ArrowDown, ArrowUp, CalendarDays, Lock, Play, Radio, Unlock, X } from 'lucide-react';
import { formUi } from '@/components/FormStyles';
import { PageHeader } from '@/components/PageHeader';
import { NeedsExtension } from '@/components/music/States';
import { playList } from '@/components/music/play';
import { createPlaylist, fetchRadio, searchSongs } from '@/data/music/api';
import { useSignedIn, useYouTubeReady } from '@/data/music/queries';
import type { Track } from '@/data/music/types';
import { queryClient } from '@/lib/queryClient';
import { emptyDraft, parseBrief, searchQueries, selectTracks, type StudioBrief, type StudioDraft } from '@/studio/studio';

const STORAGE = 'ciel.playlist-studio.v1';
const field = `w-full ${formUi.field}`;
const button = formUi.button;
const primary = formUi.primary;

function loadDraft(): StudioDraft {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE) ?? 'null') as StudioDraft | null;
    if (data?.version === 1 && typeof data.prompt === 'string' && Array.isArray(data.tracks) &&
      Array.isArray(data.excluded) && Array.isArray(data.lessArtists) &&
      (!data.brief || (Array.isArray(data.brief.terms) && Array.isArray(data.brief.seeds) && Array.isArray(data.brief.avoid)))) return data;
  } catch { /* A damaged or unavailable local store starts a fresh draft. */ }
  return emptyDraft();
}

export default function StudioPage() {
  const [draft, setDraft] = useState<StudioDraft>(loadDraft);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const operation = useRef(0);
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const { ready, missing } = useYouTubeReady();
  useEffect(() => {
    try { localStorage.setItem(STORAGE, JSON.stringify(draft)); } catch { /* Storage can be disabled. */ }
  }, [draft]);
  useEffect(() => () => { operation.current++; }, []);

  function briefChange(patch: Partial<StudioBrief>) {
    setDraft((d) => d.brief ? { ...d, brief: { ...d.brief, ...patch } } : d);
  }
  function interpret() {
    if (!draft.prompt.trim()) return;
    setDraft((d) => ({ ...d, brief: parseBrief(d.prompt) }));
    setMessage('Review the search terms before generating.');
  }
  function cancel() {
    operation.current++;
    setBusy(false);
    setMessage('Search stopped.');
  }
  async function generate(refill: boolean) {
    const brief = draft.brief ?? parseBrief(draft.prompt);
    if (!draft.prompt.trim() || !ready) return;
    const queries = searchQueries(brief);
    if (!queries.length) { setMessage('Add a search term or artist first.'); return; }
    const id = ++operation.current;
    setBusy(true);
    setMessage('Searching YouTube Music…');
    setDraft((d) => ({ ...d, brief }));
    try {
      const results = await Promise.allSettled(queries.map(searchSongs));
      const batches = results.flatMap((r) => r.status === 'fulfilled' ? [r.value] : []);
      if (id !== operation.current) return;
      const seedBatches = await Promise.allSettled(brief.seeds.map((s) => s.trim()).filter(Boolean).slice(0, 3).map(async (seed) => {
        const songs = await searchSongs(seed);
        const match = songs.find((t) => t.artists.some((a) => a.name.toLowerCase() === seed.toLowerCase()));
        if (!match) return [] as Track[];
        return (await fetchRadio(match.videoId)).candidates.map((c) => c.track);
      }));
      if (id !== operation.current) return;
      batches.unshift(...seedBatches.flatMap((r) => r.status === 'fulfilled' ? [r.value] : []));
      if (!batches.length) throw new Error('YouTube Music search failed. Try again.');
      const keep = refill ? draft.tracks : draft.tracks.filter((t) => t.locked);
      const tracks = selectTracks(brief, batches, keep, draft.excluded, draft.lessArtists);
      if (!tracks.length) { setMessage('No matching songs found. Your previous draft was kept.'); return; }
      setDraft((d) => ({ ...d, tracks }));
      setMessage(tracks.length < brief.count ? `Found ${tracks.length} of ${brief.count} songs. Try changing the terms or filling the gaps.` : 'Draft ready.');
    } catch (error) {
      if (id === operation.current) setMessage(error instanceof Error ? error.message : 'Search failed.');
    } finally { if (id === operation.current) setBusy(false); }
  }
  async function moreLike(track: Track) {
    const id = ++operation.current;
    setBusy(true); setMessage('Finding related songs…');
    try {
      const radio = await fetchRadio(track.videoId);
      if (id !== operation.current) return;
      setDraft((d) => {
        if (!d.brief) return d;
        const extended = { ...d.brief, count: Math.min(200, d.tracks.length + 5) };
        return { ...d, tracks: selectTracks(extended, [radio.candidates.map((c) => c.track)], d.tracks, d.excluded, d.lessArtists) };
      });
      setMessage('Related songs added where available.');
    } catch { if (id === operation.current) setMessage('Could not load related songs.'); }
    finally { if (id === operation.current) setBusy(false); }
  }
  function remove(videoId: string, less: boolean) {
    setDraft((d) => {
      const artist = d.tracks.find((t) => t.track.videoId === videoId)?.track.artists[0]?.name;
      return { ...d, tracks: d.tracks.filter((t) => t.track.videoId !== videoId),
        excluded: [...new Set([...d.excluded, videoId])],
        lessArtists: less && artist ? [...new Set([...d.lessArtists, artist])] : d.lessArtists };
    });
  }
  function move(index: number, delta: number) {
    setDraft((d) => {
      const to = index + delta;
      if (to < 0 || to >= d.tracks.length) return d;
      const tracks = [...d.tracks];
      const [track] = tracks.splice(index, 1);
      if (track) tracks.splice(to, 0, track);
      return { ...d, tracks };
    });
  }
  async function save() {
    if (!signedIn || !draft.brief?.title.trim() || !draft.tracks.length) return;
    setSaving(true); setMessage('Creating private playlist…');
    try {
      const id = await createPlaylist(draft.brief.title.trim(), draft.tracks.map((t) => t.track.videoId), 'Created with Ciel Playlist Studio');
      void queryClient.invalidateQueries({ queryKey: ['music', 'library'] });
      setMessage('Private playlist created.');
      navigate(`/playlist/${encodeURIComponent('VL' + id)}`);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save playlist.'); }
    finally { setSaving(false); }
  }
  const brief = draft.brief;
  return (
    <>
      <PageHeader title="Playlist Studio" />
      <main className="mx-(--body-gutter) flex max-w-3xl flex-col gap-4 py-5">
        <p className="type-body-tall text-secondary">Describe a mix, review the search terms, then edit and save your playlist.</p>
        <section className={formUi.panel}>
        <label className={formUi.label}>
          Your request
          <textarea className={field} rows={3} value={draft.prompt} disabled={busy || saving}
            placeholder="20 chill jazz tracks like Miles Davis, avoid pop"
            onChange={(e) => setDraft((d) => ({ ...d, prompt: e.target.value, brief: null }))} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={!draft.prompt.trim() || busy || saving} onClick={interpret}>Read request</button>
          {busy ? <button className={button} onClick={cancel}>Stop</button> :
            <button className={primary} disabled={!ready || !draft.prompt.trim() || saving} onClick={() => void generate(false)}>
              {draft.tracks.length ? 'Regenerate' : 'Generate'}
            </button>}
        </div>
        </section>
        <PrefetchLink to="/studio/year-by-year" className="flex items-center gap-3 rounded-[12px] bg-quinary p-4 ring-1 ring-white/10 hover:bg-quaternary">
          <CalendarDays size={22} className="text-key" />
          <span><span className="block type-body-emphasized">Year by Year</span><span className="type-callout text-secondary">Build a playlist one year at a time.</span></span>
        </PrefetchLink>
        {(draft.prompt || draft.tracks.length > 0) && !busy && !saving && <div className="flex items-center gap-2">
          <button className={button} onClick={() => {
            if (!confirmReset) { setConfirmReset(true); return; }
            setDraft(emptyDraft()); setConfirmReset(false); setMessage('');
          }}>{confirmReset ? 'Confirm clearing draft' : 'Start over'}</button>
          {confirmReset && <button className={button} onClick={() => setConfirmReset(false)}>Cancel</button>}
        </div>}
        {missing && <NeedsExtension what="Playlist Studio" />}
        {brief && <section className="grid gap-3 rounded-2xl bg-surface-raised p-4" aria-label="Playlist brief">
          <h2 className="type-title-2-emphasized">Playlist brief</h2>
          <label className="flex flex-col gap-1">Title
            <input className={field} value={brief.title} maxLength={80} disabled={busy || saving} onChange={(e) => briefChange({ title: e.target.value })} />
          </label>
          <label className="flex flex-col gap-1">Search terms, separated by commas
            <input className={field} value={brief.terms.join(',')} disabled={busy || saving}
              onChange={(e) => briefChange({ terms: e.target.value.split(',') })} />
          </label>
          <label className="flex flex-col gap-1">Reference artists
            <input className={field} value={brief.seeds.join(',')} disabled={busy || saving}
              onChange={(e) => briefChange({ seeds: e.target.value.split(',') })} />
          </label>
          <label className="flex flex-col gap-1">Avoid
            <input className={field} value={brief.avoid.join(',')} disabled={busy || saving}
              onChange={(e) => briefChange({ avoid: e.target.value.split(',') })} />
          </label>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2">Songs
              <input className="w-20 rounded-lg bg-quinary p-2" type="number" min={5} max={200} value={brief.count}
                disabled={busy || saving} onChange={(e) => briefChange({ count: Math.max(5, Math.min(200, Number(e.target.value) || 5)) })} />
            </label>
            <label className="flex items-center gap-2">Max per artist
              <input className="w-16 rounded-lg bg-quinary p-2" type="number" min={1} max={10} value={brief.maxPerArtist}
                disabled={busy || saving} onChange={(e) => briefChange({ maxPerArtist: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} />
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={brief.clean} disabled={busy || saving} onChange={(e) => briefChange({ clean: e.target.checked })} />
              Exclude explicit
            </label>
          </div>
        </section>}
        {message && <p role="status" className="type-body text-secondary">{message}</p>}
        {draft.tracks.length > 0 && <section className="flex flex-col gap-2" aria-label="Playlist draft">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto type-title-2-emphasized">Draft · {draft.tracks.length} songs</h2>
            <button className={button} onClick={() => playList(draft.tracks.map((t) => t.track), 0, { source: { title: 'Playlist Studio', type: 'other' } })}>
              <Play size={16} className="inline" /> Play
            </button>
            <button className={button} disabled={busy || saving || !ready} onClick={() => void generate(true)}>Fill gaps</button>
            <button className={primary} disabled={!signedIn || !ready || busy || saving || !brief?.title.trim()} onClick={() => void save()}>Save private playlist</button>
          </div>
          {!signedIn && <p className="type-callout text-secondary">Sign in to YouTube Music to save a playlist.</p>}
          {draft.tracks.map(({ track, locked }, index) => <div key={track.videoId} className="flex flex-wrap items-center gap-2 rounded-xl bg-quinary p-3">
            <div className="min-w-32 flex-1">
              <div className="type-body-emphasized">{track.title}</div>
              <div className="type-callout text-secondary">{track.artists.map((a) => a.name).join(', ')}</div>
            </div>
            <button className={button} aria-label={locked ? 'Unlock song' : 'Lock song'} title={locked ? 'Unlock' : 'Lock'}
              disabled={busy || saving} onClick={() => setDraft((d) => ({ ...d, tracks: d.tracks.map((t) => t.track.videoId === track.videoId ? { ...t, locked: !t.locked } : t) }))}>
              {locked ? <Lock size={16} /> : <Unlock size={16} />}
            </button>
            <button className={button} aria-label="Move up" disabled={index === 0 || busy || saving} onClick={() => move(index, -1)}><ArrowUp size={16} /></button>
            <button className={button} aria-label="Move down" disabled={index === draft.tracks.length - 1 || busy || saving} onClick={() => move(index, 1)}><ArrowDown size={16} /></button>
            <button className={button} disabled={busy || saving || !ready} onClick={() => void moreLike(track)}><Radio size={16} className="inline" /> More like this</button>
            <button className={button} disabled={busy || saving} onClick={() => remove(track.videoId, true)}>Less like this</button>
            <button className={button} aria-label="Remove song" disabled={busy || saving} onClick={() => remove(track.videoId, false)}><X size={16} /></button>
          </div>)}
        </section>}
      </main>
    </>
  );
}
