import { useState } from 'react';
import { sizedArtwork } from '@/lib/artwork';
import './artworkBackdrop.css';

/** The current cover fills the player with a softly blurred, darkened image. */
export function ArtworkBackdrop({ url, animate = false }: { url: string | null | undefined; animate?: boolean }) {
  return url ? <ArtworkImage key={url} url={url} animate={animate} /> : null;
}

function ArtworkImage({ url, animate }: { url: string; animate: boolean }) {
  const resized = sizedArtwork(url, 226);
  const [source, setSource] = useState(resized);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <div className="ciel-artwork-backdrop" data-loaded={loaded || undefined} data-motion={animate || undefined} aria-hidden="true">
      <img
        key={source}
        src={source}
        alt=""
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => {
          setLoaded(false);
          if (source !== url) setSource(url);
          else setFailed(true);
        }}
      />
    </div>
  );
}
