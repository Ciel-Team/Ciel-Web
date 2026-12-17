export interface SaavnSong {
  id: string;
  title: string;
  artists: string[];
  album: string;
  artwork: string | null;
  durationSec: number | null;
}
