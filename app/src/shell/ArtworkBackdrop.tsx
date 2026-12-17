import { useState } from 'react';
import { sizedArtwork } from '@/lib/artwork';
import './artworkBackdrop.css';

/** The current cover fills the expanded player with a static, softly blurred image. */
export function ArtworkBackdrop({ url, fallbackUrl }: { url: string | null | undefined; fallbackUrl?: string | null }) {
  const sources = [...new Set([url, fallbackUrl].flatMap((value) =>
    value ? [sizedArtwork(value, 544), value] : [],
  ))];
  return sources.length ? <ArtworkImage key={JSON.stringify(sources)} sources={sources} /> : null;
}

function ArtworkImage({ sources }: { sources: string[] }) {
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const source = sources[index];
  if (!source) return null;

  return (
    <div className="ciel-artwork-backdrop" data-loaded={loaded || undefined} aria-hidden="true">
      <img
        key={source}
        src={source}
        alt=""
        decoding="async"
        referrerPolicy="no-referrer"
        ref={(image) => {
          if (!loaded && image?.complete && image.naturalWidth > 0) setLoaded(true);
        }}
        onLoad={() => setLoaded(true)}
        onError={() => {
          setLoaded(false);
          setIndex((current) => current + 1);
        }}
      />
    </div>
  );
}
