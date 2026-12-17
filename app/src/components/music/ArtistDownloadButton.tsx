import { useEffect, useRef, useState } from 'react';
import { Download, Square } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { artistCatalog, needsCatalogConfirmation } from '@/data/music/artistCatalog';
import type { Track } from '@/data/music/types';
import { desktop } from '@/desktop';
import { downloadedTracks } from '@/playback/downloadIndex';
import { downloadCatalogTrack } from '@/playback/download';

type Status = { phase: 'loading' | 'downloading' | 'done' | 'error'; label: string } | null;

/** Download the artist's complete catalog, skipping files already present. */
export function ArtistDownloadButton({ id, name }: { id: string; name: string }) {
  const [status, setStatus] = useState<Status>(null);
  const [confirmation, setConfirmation] = useState<Track[] | null>(null);
  const cancelled = useRef(false);
  useEffect(() => () => { cancelled.current = true; }, []);

  async function run(tracks: Track[]) {
    setConfirmation(null);
    let saved = 0, failed = 0;
    setStatus({ phase: 'downloading', label: `0 / ${tracks.length}` });
    for (const track of tracks) {
      if (cancelled.current) break;
      if (await downloadCatalogTrack(track)) saved++;
      else failed++;
      setStatus({ phase: 'downloading', label: `${saved + failed} / ${tracks.length}` });
    }
    setStatus({ phase: 'done', label: `${cancelled.current ? 'Stopped' : 'Finished'} · ${saved} saved${failed ? `, ${failed} failed` : ''}` });
  }

  async function start() {
    cancelled.current = false;
    setStatus({ phase: 'loading', label: 'Loading catalog…' });
    try {
      const [tracks, saved] = await Promise.all([artistCatalog(id), downloadedTracks()]);
      if (cancelled.current) { setStatus(null); return; }
      const existing = new Set(saved.map((track) => track.videoId));
      const queue = tracks.filter((track) => !existing.has(track.videoId));
      if (!queue.length) { setStatus({ phase: 'done', label: 'All songs are already downloaded.' }); return; }
      if (needsCatalogConfirmation(queue.length)) { setStatus(null); setConfirmation(queue); return; }
      await run(queue);
    } catch (error) {
      setStatus({ phase: 'error', label: error instanceof Error ? error.message : 'Could not download this artist.' });
    }
  }

  if (!desktop?.downloads) return null;
  const busy = status?.phase === 'loading' || status?.phase === 'downloading';
  return <>
    <button type="button" className="rounded-full bg-black/55 px-4 py-2 text-sm font-semibold text-white"
      aria-label={busy ? `Stop downloading ${name}` : `Download ${name}`}
      onClick={() => { if (busy) { cancelled.current = true; setStatus({ phase: 'loading', label: 'Stopping…' }); } else void start(); }}>
      {busy ? <Square size={15} className="mr-1 inline" /> : <Download size={15} className="mr-1 inline" />}
      {busy ? 'Stop download' : 'Download artist'}
    </button>
    {status && <p role="status" className="text-xs text-white">{status.label}</p>}
    {confirmation && <ConfirmDialog title="Download artist?" confirmLabel="Download"
      onCancel={() => setConfirmation(null)} onConfirm={() => void run(confirmation)}>
      Download {confirmation.length} songs by {name}? This may use substantial storage and data.
    </ConfirmDialog>}
  </>;
}
