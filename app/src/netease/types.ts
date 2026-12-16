export interface NeteaseSong {
  id: string;
  title: string;
  artists: string[];
  album: string;
  artwork: string | null;
  durationSec: number | null;
}

export interface NeteaseStream {
  url: string;
  codec: string | null;
  kbps: number | null;
}
