import { useState } from 'react';
import { Check, Plus } from '@/components/icons/UiIcons';
import { setArtistFollowed } from '@/data/music/api';
import { useSignedIn } from '@/data/music/queries';
import type { MusicItem } from '@/data/music/types';
import { useOwnLibrary } from '@/state/ownLibrary';
import { toast } from '@/state/toast';

/** An artist as Library keeps it. */
export function artistItem(id: string, name: string, thumbnail: string | null): MusicItem {
  return { kind: 'artist', id, title: name, subtitle: 'Artist', artists: [], album: null, thumbnail, wide: false, durationSec: null, explicit: false };
}

/** Follows the artists on YouTube Music when signed in, and always in your library on this computer. */
export function followArtists(artists: MusicItem[], followed: boolean, signedIn: boolean) {
  const { setFollowed } = useOwnLibrary.getState();
  for (const artist of artists) {
    setFollowed(artist, followed);
    if (signedIn) void setArtistFollowed(artist.id, followed).catch(() => toast('YouTube Music didn’t take the follow'));
  }
}

/** Follow / Following on an artist page, signed in or not. */
export function FollowButton({ artist, subscribed }: { artist: MusicItem; subscribed: boolean }) {
  const signedIn = useSignedIn();
  const kept = useOwnLibrary((s) => s.followed.some((a) => a.id === artist.id));
  // The page's own answer is from when it loaded: a tap here wins until it loads again.
  const [tapped, setTapped] = useState<{ artistId: string; value: boolean } | null>(null);
  // Artist routes reuse this component; an optimistic tap belongs only to the artist it changed.
  const on = (tapped?.artistId === artist.id ? tapped.value : null) ?? (kept || (signedIn && subscribed));
  return (
    <button
      type="button"
      aria-pressed={on}
      className="flex h-9 items-center gap-1.5 rounded-pill border-[0.75px] border-quaternary bg-quinary px-4 type-callout-emphasized text-primary enabled:hover:bg-quaternary"
      onClick={() => {
        setTapped({ artistId: artist.id, value: !on });
        followArtists([artist], !on, signedIn);
      }}
    >
      {on ? <Check size={16} strokeWidth={2.4} /> : <Plus size={16} strokeWidth={2.4} />}
      {on ? 'Following' : 'Follow'}
    </button>
  );
}
