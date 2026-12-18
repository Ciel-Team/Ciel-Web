import { useSearchParams } from 'react-router';
import { Play } from '@/components/icons/UiIcons';
import { PageHeader } from '@/components/PageHeader';
import { usePlayer } from '@/state/player';

export default function WatchPage() {
  const [params] = useSearchParams();
  const videoId = params.get('v') ?? '';
  const valid = /^[A-Za-z0-9_-]{11}$/.test(videoId);
  return <div className="mx-auto max-w-[640px]">
    <PageHeader title="Shared song" back fallback="/home" />
    <div className="mx-(--body-gutter) mt-5">
      {valid ? <button type="button" className="inline-flex items-center gap-2 rounded-pill bg-key px-5 py-2 text-white"
        onClick={() => void usePlayer.getState().playVideo(videoId, { title: 'Shared song' })}>
        <Play size={17} /> Play song
      </button> : <p className="text-secondary">This song link is invalid.</p>}
    </div>
  </div>;
}
