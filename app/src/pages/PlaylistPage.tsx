import { useCallback } from 'react';
import { useParams } from 'react-router';
import { DetailHeader } from '@/components/music/DetailHeader';
import { playList, shuffleList } from '@/components/music/play';
import { EmptyState, LoadError, LoadMoreError, NeedsExtension } from '@/components/music/States';
import { TrackList } from '@/components/music/TrackList';
import { usePlaylist, useYouTubeReady } from '@/data/music/queries';
import { useArtworkColor } from '@/lib/artworkColor';
import { usePageTint } from '@/lib/usePageTint';
import { PlaylistSkeleton } from '@/skeletons/PageSkeletons';
import { detailFooter } from './pageStyles';
import { localLists } from '@/link/renderer';

/** A playlist (report §14): header, then the artwork track list, loading on as you scroll. */
function RemotePlaylistPage() {
  const id = decodeURIComponent(useParams().id ?? '');
  const { missing } = useYouTubeReady();
  const playlist = usePlaylist(id);
  const header = playlist.data?.pages[0]?.header ?? null;
  usePageTint(useArtworkColor(header?.thumbnail));

  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = playlist;
  const onNearEnd = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  if (missing) return <NeedsExtension />;
  if (playlist.isError && !playlist.data) return <LoadError error={playlist.error} onRetry={() => void playlist.refetch()} />;
  if (!playlist.data || !header) return <PlaylistSkeleton />;

  const tracks = playlist.data.pages.flatMap((page) => page.tracks);
  const context = { source: { title: header.title, type: 'playlist' as const, id } };
  return (
    <>
      <DetailHeader
        info={header}
        source={context.source}
        canPlay={tracks.length > 0}
        onPlay={() => playList(tracks, 0, context)}
        onShuffle={() => shuffleList(tracks, context)}
      />
      <TrackList tracks={tracks} variant="playlist" onNearEnd={onNearEnd} source={context.source} />
      {isFetchingNextPage && <div className="flex justify-center py-5 type-callout text-secondary">Getting more songs…</div>}
      {playlist.isFetchNextPageError && <LoadMoreError onRetry={() => void fetchNextPage()} />}
      <footer className={detailFooter}>
        <p>{header.meta}</p>
      </footer>
    </>
  );
}

export default function PlaylistPage() {
  const id = decodeURIComponent(useParams().id ?? '');
  if (!id.startsWith('local:offline:')) return <RemotePlaylistPage />;
  const list = localLists().find((l) => l.id === id.slice('local:offline:'.length));
  if (!list) return <EmptyState title="Playlist not found" />;
  const context = { source: { title: list.title, type: 'playlist' as const, id } };
  return <>
    <DetailHeader info={{ title: list.title, subtitle: 'Local playlist', meta: `${list.songs.length} songs`, description: null,
      thumbnail: list.songs[0]?.thumbnail ?? null, artists: [], explicit: false, library: null }}
      source={context.source} canPlay={!!list.songs.length} onPlay={() => playList(list.songs, 0, context)}
      onShuffle={() => shuffleList(list.songs, context)} />
    <TrackList tracks={list.songs} variant="playlist" source={context.source} />
  </>;
}
