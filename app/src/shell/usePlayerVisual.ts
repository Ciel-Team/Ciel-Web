import { useEffect, useState } from 'react';

/** Video playback is an explicit choice for the current track. */
export function usePlayerVisual(videoId: string | null | undefined, available: boolean) {
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    setSelected(null);
  }, [videoId, available]);
  const showVideo = available && !!videoId && selected === videoId;
  return {
    showVideo,
    toggleVideo: () => {
      if (available && videoId) setSelected(showVideo ? null : videoId);
    },
  };
}
