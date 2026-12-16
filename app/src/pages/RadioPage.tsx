import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/PageHeader';
import { PrefetchLink } from '@/components/PrefetchLink';
import { TrackLockup } from '@/components/music/Lockups';
import { EmptyState, LoadError } from '@/components/music/States';
import { rankRadioSeeds } from '@/data/music/radioSeeds';
import { loadLocalRadioHistory } from '@/playback/desktopReplay';
import { usePlayer } from '@/state/player';
import { toast } from '@/state/toast';

export default function RadioPage() {
  const history = useQuery({ queryKey: ['local-radio-seeds'], queryFn: loadLocalRadioHistory, staleTime: 0 });
  const startRadio = usePlayer((s) => s.startRadio);
  const seeds = rankRadioSeeds(history.data?.flatMap((bucket) => bucket.tracks) ?? []);
  return (
    <>
      <PageHeader title="Your radio" back fallback="/home" />
      {history.isError && <LoadError error={history.error} onRetry={() => void history.refetch()} />}
      {history.isSuccess && !seeds.length && (
        <>
          <EmptyState title="No listening history yet" detail="Play songs to build radio stations from your most-listened tracks." />
          <PrefetchLink to="/search" className="text-key">Search for music</PrefetchLink>
        </>
      )}
      <ul>
        {seeds.map((track) => (
          <li key={track.videoId}>
            <TrackLockup
              item={{ kind: 'song', id: track.videoId, title: track.title, subtitle: track.artists.map((a) => a.name).join(', '),
                artists: track.artists, album: track.album, thumbnail: track.thumbnail, wide: false, durationSec: null, explicit: false }}
              onPlay={() => void startRadio(track).catch(() => toast('Couldn’t start a radio for this song'))}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
