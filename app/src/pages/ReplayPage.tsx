import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Play, Share2 } from '@/components/icons/UiIcons';
import { PageHeader } from '@/components/PageHeader';
import { ReplayCards } from '@/replay/ReplayCards';
import { ReplayStory } from '@/replay/ReplayStory';
import { storyPages, type StoryPage } from '@/replay/cards';
import { formatListening, PERIOD_LABELS, REPLAY_PERIODS, summarizeReplay, type ReplayPeriod, type ReplayRow } from '@/replay/model';
import { useReplay, clearReplay } from '@/replay/store';
import { usePlayer } from '@/state/player';
import { toast } from '@/state/toast';
import type { Track } from '@/data/music/types';
import { Dialog, DialogButton } from '@/components/Dialog';

function asTrack(row: ReplayRow): Track {
  const t = row.track;
  return { videoId: t.videoId, title: t.title, artists: [{ name: t.artist, id: null }],
    album: t.album ? { name: t.album, id: t.albumId } : null, thumbnail: t.artwork,
    durationSec: t.durationSec || null, explicit: false, index: null, plays: null };
}

export default function ReplayPage() {
  const [params, setParams] = useSearchParams();
  const { sessions, loaded, error } = useReplay();
  const [confirmClear, setConfirmClear] = useState(false);
  const [group, setGroup] = useState<{ kind: 'artist' | 'album'; row: ReplayRow } | null>(null);
  const rawPeriod = params.get('period');
  const period: ReplayPeriod = REPLAY_PERIODS.find((p) => p === rawPeriod) ?? 'all';
  const summary = useMemo(() => summarizeReplay(sessions, period), [sessions, period]);
  const requested = params.get('story');
  const story = storyPages(summary).find((p) => p === requested) as StoryPage | undefined;
  const groupSongs = group ? summary.songs.filter(({ track }) => group.kind === 'artist'
    ? track.artist.trim().toLocaleLowerCase() === group.row.key
    : (track.albumId ? track.albumId === group.row.key :
      track.album === group.row.track.album && track.artist === group.row.track.artist)) : [];
  const openStory = (page?: StoryPage) => {
    const next = new URLSearchParams(params);
    if (page) next.set('story', page); else next.delete('story');
    setParams(next, { replace: !page });
  };
  const share = async () => {
    const text = `My Ciel Replay · ${PERIOD_LABELS[period]}\n${formatListening(summary.totalMs)} listened\nTop song: ${summary.songs[0]?.title ?? '—'}\nTop artist: ${summary.artists[0]?.title ?? '—'}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Ciel Replay', text });
      else { await navigator.clipboard.writeText(text); toast('Replay copied'); }
    } catch { /* Sharing was canceled or unavailable. */ }
  };
  return <>
    <PageHeader title="Replay" back fallback="/library" />
    <div className="mx-(--body-gutter) mt-5 pb-12">
      <div className="mb-6 flex flex-wrap gap-2" aria-label="Replay period">
        {REPLAY_PERIODS.map((p) => <button key={p} aria-pressed={period === p}
          className={`rounded-full px-4 py-2 type-callout-emphasized ${period === p ? 'bg-key text-white' : 'bg-quinary text-primary'}`}
          onClick={() => setParams({ period: p })}>{PERIOD_LABELS[p]}</button>)}
      </div>
      {error && <p role="status" className="mb-4 text-secondary">{error}</p>}
      {!loaded ? <p className="text-secondary">Loading Replay…</p> : !summary.totalMs ?
        <div className="rounded-2xl bg-quinary p-6">
          <h2 className="type-title-2-emphasized">No listening activity yet</h2>
          <p className="mt-2 text-secondary">Play music on this device to build your Replay for this period.</p>
        </div> : <>
          <ReplayCards summary={summary} />
          <div className="my-5 flex flex-wrap gap-3">
            <button className="inline-flex items-center gap-2 rounded-full bg-key px-5 py-2.5 text-white" onClick={() => openStory('intro')}>
              <Play size={18} fill="currentColor" /> Play your Replay
            </button>
            <button className="inline-flex items-center gap-2 rounded-full bg-quinary px-5 py-2.5" onClick={() => void share()}>
              <Share2 size={18} /> Share summary
            </button>
          </div>
          {([['Top songs', summary.songs], ['Top artists', summary.artists], ['Top albums', summary.albums]] as const)
            .filter(([, rows]) => rows.length > 0).map(([title, rows]) => <section key={title} className="mt-8">
              <h2 className="mb-3 type-header-emphasized">{title}</h2>
              <ol className="max-w-3xl">
                {rows.slice(0, 20).map((row, i) => <li key={row.key}>
                  <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-quinary"
                    onClick={() => title === 'Top songs'
                      ? usePlayer.getState().playTracks(rows.map(asTrack), i, { title, type: 'other' })
                      : setGroup({ kind: title === 'Top artists' ? 'artist' : 'album', row })}>
                    <span className="w-6 text-center text-secondary">{i + 1}</span>
                    {row.artwork && <img src={row.artwork} alt="" loading="lazy" className="size-12 rounded-md object-cover" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate type-body-emphasized">{row.title}</span>
                      {row.subtitle && <span className="block truncate text-secondary">{row.subtitle}</span>}
                    </span>
                    <span className="text-secondary">{formatListening(row.ms)}</span>
                  </button>
                </li>)}
              </ol>
            </section>)}
          <button className="mt-8 text-red underline" onClick={() => setConfirmClear(true)}>Clear local Replay history</button>
        </>}
    </div>
    {story && summary.totalMs > 0 && <ReplayStory key={`${period}:${story}`} summary={summary} start={story} onClose={() => openStory()} />}
    {group && <Dialog title={group.row.title} onClose={() => setGroup(null)}
      actions={<DialogButton onClick={() => setGroup(null)}>Close</DialogButton>}>
      <div className="flex flex-col">
        {groupSongs.map((row, i) => <button key={row.key} className="rounded-lg px-3 py-2 text-left hover:bg-quinary"
          onClick={() => { usePlayer.getState().playTracks(groupSongs.map(asTrack), i, { title: group.row.title, type: 'other' }); setGroup(null); }}>
          <span className="block type-body-emphasized">{row.title}</span>
          <span className="text-secondary">{formatListening(row.ms)}</span>
        </button>)}
      </div>
    </Dialog>}
    {confirmClear && <Dialog title="Clear Replay history?" description="This removes listening statistics stored on this device."
      onClose={() => setConfirmClear(false)} actions={<>
        <DialogButton onClick={() => setConfirmClear(false)}>Cancel</DialogButton>
        <DialogButton tone="destructive" onClick={() => { void clearReplay(); setConfirmClear(false); }}>Clear</DialogButton>
      </>} />}
  </>;
}
