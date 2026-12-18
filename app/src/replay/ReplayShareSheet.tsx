import { useEffect, useState } from 'react';
import { Dialog, DialogButton } from '@/components/Dialog';
import { partySettings } from '@/party/listenTogether';
import { toast } from '@/state/toast';
import { useReplay } from './store';
import type { ReplaySummary } from './model';
import type { StoryPage } from './cards';
import { renderReplayPoster } from './shareReplayStory';
import { useReplayArtistArt } from './useReplayArtistArt';

export function ReplayShareSheet({ summary, page, wide = false, onClose }: {
  summary: ReplaySummary; page: StoryPage | null; wide?: boolean; onClose: () => void;
}) {
  const currentSessions = useReplay((s) => s.sessions);
  const [snapshot] = useState(() => ({ summary, sessions: currentSessions }));
  const displaySummary = useReplayArtistArt(snapshot.summary);
  const holder = partySettings().nickname.trim() || 'Ciel Listener';
  const [poster, setPoster] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let url: string | undefined;
    setPoster(null); setFailed(false);
    void renderReplayPoster(displaySummary, page, holder, snapshot.sessions, wide).then((blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setPoster({ blob, url });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [displaySummary, page, holder, snapshot, wide]);

  const save = () => {
    if (!poster) return;
    const link = document.createElement('a');
    link.href = poster.url; link.download = 'ciel-replay.png'; link.click();
  };
  const share = async () => {
    if (!poster) return;
    const files = [new File([poster.blob], 'ciel-replay.png', { type: 'image/png' })];
    try {
      if (navigator.canShare?.({ files }) && navigator.share) await navigator.share({ files, title: 'Ciel Replay' });
      else if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': poster.blob })]);
        toast('Replay image copied');
      } else save();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast('Couldn’t share the image');
    }
  };
  return <Dialog title="Share Replay" description={page ? 'Share this moment from your Replay.' : 'Share a picture of your listening highlights.'}
    onClose={onClose} actions={<>
      <DialogButton onClick={onClose}>Close</DialogButton>
      <DialogButton disabled={!poster} onClick={save}>Save image</DialogButton>
      <DialogButton tone="primary" disabled={!poster} onClick={() => void share()}>Share</DialogButton>
    </>}>
    <div className="grid min-h-[180px] place-items-center">
      {poster ? <img src={poster.url} alt="Replay image preview" className={`${wide ? 'aspect-[16/9] w-full' : 'aspect-[9/16]'} max-h-[min(42dvh,320px)] rounded-[16px] shadow-glass`} />
        : <p role="status" className="text-secondary">{failed ? 'Couldn’t create the image.' : 'Preparing image…'}</p>}
    </div>
  </Dialog>;
}
