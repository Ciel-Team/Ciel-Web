import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { PrefetchLink } from '@/components/PrefetchLink';
import { playList } from '@/components/music/play';
import { createPlaylist, searchSongs } from '@/data/music/api';
import { useSignedIn, useYouTubeReady } from '@/data/music/queries';
import type { Track } from '@/data/music/types';
import { localLists, putLocalList, removeLocalList } from '@/link/renderer';
import { chooseYear, nextYear, readYears, writeYears, yearPlaylist, type YearSession } from '@/studio/yearByYear';
import { formUi } from '@/components/FormStyles';
import { StudioTrackRow } from '@/components/StudioTrackRow';

const button = formUi.button;
const field = formUi.field;
const yearNow = new Date().getFullYear();

export default function YearByYearPage() {
  const [sessions, setSessions] = useState(readYears);
  const [open, setOpen] = useState<string | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [start, setStart] = useState(2000);
  const [end, setEnd] = useState(yearNow);
  const [perYear, setPerYear] = useState(10);
  const [genre, setGenre] = useState('');
  const [status, setStatus] = useState('');
  const [retry, setRetry] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const candidatesRef = useRef<HTMLElement>(null);
  const yearsRef = useRef<HTMLUListElement>(null);
  const signedIn = useSignedIn();
  const { ready } = useYouTubeReady();
  const session = sessions.find((s) => s.id === open);
  const hasCandidates = !!(session && year !== null && session.candidates[year]?.length);
  useEffect(() => {
    const list = yearsRef.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="step"]');
    if (list && current) list.scrollTop = Math.max(0, current.offsetTop - list.clientHeight / 2 + current.offsetHeight / 2);
  }, [year, open]);
  function update(next: YearSession) {
    setSessions((all) => { const result = all.map((s) => s.id === next.id ? next : s); writeYears(result); return result; });
  }
  useEffect(() => {
    if (!session || year === null || hasCandidates || !ready) return;
    let cancelled = false;
    setStatus('Loading candidates…');
    const query = [session.genre, String(year), 'hits'].filter(Boolean).join(' ');
    const taken = new Set(Object.entries(session.winners).filter(([y]) => Number(y) !== year).map(([, t]) => t.videoId));
    void searchSongs(query).then((songs) => {
      if (cancelled) return;
      const seen = new Set<string>();
      const candidates = songs.filter((t) => !taken.has(t.videoId) && !seen.has(t.videoId) && !!seen.add(t.videoId)).slice(0, session.perYear);
      if (!candidates.length) { setStatus('No candidates found. Retry to search again.'); return; }
      update({ ...session, candidates: { ...session.candidates, [year]: candidates } });
      setStatus('');
    }).catch(() => { if (!cancelled) setStatus('Could not load candidates. Retry to search again.'); });
    return () => { cancelled = true; };
  // A successful load changes hasCandidates and stops the request.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, year, hasCandidates, ready, retry]);

  function create() {
    if (start < 1950 || end > yearNow || start > end || perYear < 3 || perYear > 20) return;
    const id = crypto.randomUUID();
    const title = `Year by Year — ${genre.trim() ? genre.trim() + ' ' : ''}${start}–${end}`;
    const next: YearSession = { id, title, start, end, perYear, genre: genre.trim(), winners: {}, candidates: {}, history: [] };
    putLocalList({ id, title, songs: [] });
    const all = [next, ...sessions]; writeYears(all); setSessions(all);
    setOpen(id); setYear(start); setStatus('');
  }
  function pick(track: Track) {
    if (!session || year === null) return;
    const next = chooseYear(session, year, track);
    if (next === session) return;
    const current = localLists().find((l) => l.id === session.id)?.songs ?? [];
    putLocalList({ id: session.id, title: session.title, songs: yearPlaylist(next, current) });
    update(next); setYear(nextYear(next)); setStatus('');
  }
  function remove() {
    if (!session || !window.confirm(nextYear(session) === null ? 'Delete this challenge? Its playlist will be kept.' : 'Delete this challenge and its unfinished playlist?')) return;
    if (nextYear(session) !== null) removeLocalList(session.id);
    const all = sessions.filter((s) => s.id !== session.id); writeYears(all); setSessions(all);
    setOpen(null); setYear(null); setStatus('');
  }
  async function sync() {
    if (!session || !signedIn || nextYear(session) !== null || syncing) return;
    setSyncing(true); setStatus('Creating private playlist…');
    try {
      const songs = yearPlaylist(session, []);
      const remoteId = await createPlaylist(session.title, songs.map((t) => t.videoId), 'Created with Ciel Year by Year');
      update({ ...session, remoteId }); setStatus('Private playlist created on YouTube Music.');
    } catch { setStatus('Could not create the playlist. Try again.'); }
    finally { setSyncing(false); }
  }
  const list = session ? localLists().find((l) => l.id === session.id)?.songs ?? [] : [];
  const candidates = session && year !== null ? session.candidates[year] ?? [] : [];
  return <>
    <PageHeader title="Year by Year" back fallback="/studio" />
    <div className={formUi.content}>
      {!session ? <>
        <p className="type-body text-secondary">Pick your favourite song from every year. Each winner goes straight into the challenge’s playlist, in year order.</p>
        <section className={formUi.panel}>
          <h2 className="type-title-3-emphasized">Challenge settings</h2>
          <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
          <label className={formUi.label}>Starting year <input className={field} type="number" min={1950} max={end} value={start} onChange={(e) => setStart(Number(e.target.value))} /></label>
          <label className={formUi.label}>Ending year <input className={field} type="number" min={start} max={yearNow} value={end} onChange={(e) => setEnd(Number(e.target.value))} /></label>
          </div>
          <label className={formUi.label}>Songs per year <input className={field} type="number" min={3} max={20} value={perYear} onChange={(e) => setPerYear(Number(e.target.value))} /></label>
          <label className={formUi.label}>Genre, language or artist (optional) <input className={field} maxLength={40} value={genre} onChange={(e) => setGenre(e.target.value)} /></label>
          <button className={`justify-self-start ${formUi.primary}`} disabled={!Number.isInteger(start) || !Number.isInteger(end) || start < 1950 || end > yearNow || start > end || perYear < 3 || perYear > 20} onClick={create}>Start challenge</button>
        </section>
        {!!sessions.length && <section className="space-y-3">
          <h2 className="type-title-2-emphasized">Your challenges</h2>
          <ul className={formUi.list}>{sessions.map((s) => <li key={s.id} className={formUi.listRow}>
            <button className="flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-quaternary" onClick={() => { setOpen(s.id); setYear(nextYear(s)); setStatus(''); }}>
              <span className="min-w-0 flex-1"><span className="block type-body-emphasized">{s.title}</span>
                <span className="block type-callout text-secondary">{Object.keys(s.winners).length} of {s.end - s.start + 1} years</span></span>
              <ChevronRight size={18} className="text-tertiary" />
            </button>
          </li>)}</ul>
        </section>}
      </> : <>
        <div className="flex flex-wrap gap-2">
          <button className={button} onClick={() => { setOpen(null); setYear(null); setStatus(''); }}>Challenges</button>
          <button className={button} disabled={!list.length} onClick={() => playList(list, 0, { source: { title: session.title, type: 'playlist', id: session.id } })}>Play playlist</button>
          <PrefetchLink className={button} to={'/playlist/' + encodeURIComponent('local:offline:' + session.id)}>Open playlist</PrefetchLink>
        </div>
        <div className="space-y-1">
          <h2 className="type-title-2-emphasized">{session.title}</h2>
          <p className="type-body text-secondary">{Object.keys(session.winners).length} of {session.end - session.start + 1} years</p>
        </div>
        {year !== null && <section ref={candidatesRef} className="grid scroll-mt-5 gap-3">
          <h3 className="type-title-3-emphasized">Choose your song of {year}</h3>
          {!ready && !candidates.length && <p className="type-body text-secondary">Connect YouTube Music to load candidates.</p>}
          {!!candidates.length && <ul className={formUi.list}>{candidates.map((t) => <StudioTrackRow key={t.videoId} track={t}>
            <button className={button} onClick={() => playList(candidates, candidates.indexOf(t), { source: { title: String(year), type: 'other' } })}>Play</button>
            <button className={button} disabled={syncing || session.winners[year]?.videoId === t.videoId} onClick={() => pick(t)}>Pick</button>
          </StudioTrackRow>)}</ul>}
          {!candidates.length && <button className={`justify-self-start ${button}`} onClick={() => setRetry((n) => n + 1)}>Retry</button>}
        </section>}
        {nextYear(session) === null && <button className={button} disabled={!signedIn || syncing || !!session.remoteId} onClick={() => void sync()}>{session.remoteId ? 'Saved to YouTube Music' : 'Save to YouTube Music'}</button>}
        <section className="grid gap-3">
          <h3 className="type-title-3-emphasized">Years</h3>
          <ul ref={yearsRef} className={`${formUi.list} relative max-h-80 overflow-y-auto`} aria-label="Challenge years">
            {Array.from({ length: session.end - session.start + 1 }, (_, i) => session.start + i).map((y) =>
              <li key={y} className={formUi.listRow}>
                <button className={`flex w-full items-center gap-3 px-4 py-3 text-start type-body ${year === y ? 'bg-quaternary' : 'enabled:hover:bg-quaternary'} disabled:text-tertiary`}
                  aria-current={year === y ? 'step' : undefined} disabled={!session.winners[y] && y !== nextYear(session)}
                  onClick={() => { setYear(y); setStatus(''); requestAnimationFrame(() => candidatesRef.current?.scrollIntoView({ block: 'start' })); }}>
                  <span className="w-12 flex-none type-body-emphasized">{y}</span>
                  <span className="min-w-0 flex-1 truncate text-secondary">{session.winners[y]?.title ?? 'Not selected yet'}</span>
                  {session.winners[y] ? <Check size={16} className="text-key" /> : year === y ? <ChevronRight size={16} className="text-secondary" /> : null}
                </button>
              </li>)}
          </ul>
        </section>
        <button className={`self-start ${button}`} onClick={remove}>Delete challenge</button>
      </>}
      {status && <p role="status" className="type-body text-secondary">{status}</p>}
    </div>
  </>;
}
