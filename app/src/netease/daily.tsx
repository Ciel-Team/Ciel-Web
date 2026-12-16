import { useQuery } from '@tanstack/react-query';
import { TrackShelf } from '@/components/music/ShelfView';
import { desktop } from '@/desktop';
import { neteaseTracks } from './search';

export function NeteaseDaily() {
  const api = desktop?.netease;
  const account = useQuery({ queryKey: ['netease', 'account'], queryFn: () => api!.account(), enabled: !!api });
  const daily = useQuery({ queryKey: ['netease', 'daily'], queryFn: () => api!.daily(), enabled: !!api && !!account.data?.signedIn });
  if (!daily.data?.length) return null;
  return <TrackShelf title="NetEase Daily Picks" tracks={neteaseTracks(daily.data)} source={{ title: 'NetEase Daily Picks', type: 'home' }} />;
}
