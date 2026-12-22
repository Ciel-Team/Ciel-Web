import { StarFilledIcon, StarIcon } from '@/components/icons/Transport';
import { useLikeStatus, useSetLiked, useSignedIn } from '@/data/music/queries';
import { useOwnLibrary } from '@/state/ownLibrary';
import { usePlayer } from '@/state/player';

interface FavoriteButtonProps {
  videoId: string | null;
  className?: string;
  size?: number;
}

/**
 * Apple's Favorite star, backed by YouTube Music's like (a liked song joins
 * Liked Music), whose state is read from the track's watch page as YouTube's
 * own player reads it. Signed out, the playing song is liked in your library
 * on this computer instead.
 */
export function FavoriteButton({ videoId, className, size = 18 }: FavoriteButtonProps) {
  const signedIn = useSignedIn();
  const status = useLikeStatus(videoId);
  const setLiked = useSetLiked();
  const playing = usePlayer((s) => s.queue[s.index]?.track ?? null);
  const kept = useOwnLibrary((s) => !!videoId && s.liked.some((t) => t.videoId === videoId));
  const toggleKept = useOwnLibrary((s) => s.toggleLiked);
  if (!videoId || (!signedIn && playing?.videoId !== videoId)) return null;
  const liked = signedIn ? status.data === 'LIKE' : kept;
  return (
    <button
      className={className}
      aria-label={liked ? 'Unfavorite' : 'Favorite'}
      aria-pressed={liked}
      disabled={signedIn && status.isPending}
      onClick={(event) => {
        event.stopPropagation();
        if (signedIn) setLiked.mutate({ videoId, liked: !liked });
        else if (playing) toggleKept(playing);
      }}
    >
      {liked ? <StarFilledIcon size={size} /> : <StarIcon size={size} />}
    </button>
  );
}
