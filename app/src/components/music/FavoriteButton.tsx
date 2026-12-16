import { useState } from 'react';
import { StarFilledIcon, StarIcon } from '@/components/icons/Transport';
import { useLikeStatus, useSetLiked, useSignedIn } from '@/data/music/queries';
import type { Track } from '@/data/music/types';
import { toast } from '@/state/toast';

interface FavoriteButtonProps {
  videoId: string | null;
  className?: string;
  size?: number;
  track?: Track | null;
}

/**
 * Apple's Favorite star, backed by YouTube Music's like (a liked song joins
 * Liked Music). Guest favorites are kept on this device. Signed-in state is
 * read from the track's watch page. The star bounces once
 * when a favorite succeeds; the global reduced-motion rule stills it.
 */
export function FavoriteButton({ videoId, track, className, size = 18 }: FavoriteButtonProps) {
  const signedIn = useSignedIn();
  const status = useLikeStatus(videoId);
  const setLiked = useSetLiked();
  const [bounce, setBounce] = useState(0);
  if (!videoId) return null;
  const liked = status.data === 'LIKE';
  return (
    <button
      className={className}
      aria-label={liked ? 'Unfavorite' : 'Favorite'}
      aria-pressed={liked}
      disabled={signedIn && status.isPending}
      onClick={(event) => {
        event.stopPropagation();
        setLiked.mutate({ videoId, liked: !liked, ...(track && { track }) }, {
          onSuccess: () => !liked && setBounce((n) => n + 1),
          onError: () => toast('Couldn’t update your favorites'),
        });
      }}
    >
      <span key={bounce} className={`inline-grid ${bounce ? 'animate-symbol-bounce' : ''}`}>
        {liked ? <StarFilledIcon size={size} /> : <StarIcon size={size} />}
      </span>
    </button>
  );
}
